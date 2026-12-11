import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { PreviousMeme } from '../utils/memePrompt';
import type { Caption } from '../utils/memeText';
import { deleteMemeImage, loadConversations, saveConversations } from '../utils/storage';

export interface UserMessage {
  id: string;
  role: 'user';
  text: string;
  createdAt: number;
}

export interface MemeMessage {
  id: string;
  role: 'assistant';
  kind: 'meme';
  /** A file name, not a path: the app container moves between installs. */
  imageFile: string;
  topText: string;
  bottomText: string;
  /** Kept so "new picture, same caption" can redraw it. */
  scene: string;
  /** Kept so regenerate can replay the exact request. */
  request: string;
  previous?: PreviousMeme;
  createdAt: number;
}

export interface ErrorMessage {
  id: string;
  role: 'assistant';
  kind: 'error';
  text: string;
  request?: string;
  previous?: PreviousMeme;
  createdAt: number;
}

export type Message = UserMessage | MemeMessage | ErrorMessage;

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
}

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const isMemeMessage = (message: Message): message is MemeMessage =>
  message.role === 'assistant' && message.kind === 'meme';

const SAVE_DEBOUNCE_MS = 300;
const MAX_TITLE_LENGTH = 40;

/** "Create a meme about Monday mornings." → "Monday mornings" */
export function titleFromPrompt(prompt: string): string {
  const topic = prompt
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(please\s+)?(create|make|generate|give me|write)\s+(me\s+)?(a\s+|an\s+)?(funny\s+)?(meme|memes)\s*(about|on|for|of)?\s*/i, '')
    .replace(/[.!?]+$/, '');
  const title = topic || prompt.trim();
  const capitalized = title.charAt(0).toUpperCase() + title.slice(1);
  return capitalized.length > MAX_TITLE_LENGTH
    ? `${capitalized.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…`
    : capitalized;
}

export function lastMeme(conversation: Conversation | null): MemeMessage | undefined {
  return conversation?.messages.findLast(isMemeMessage);
}

interface ConversationsValue {
  /** False until the saved chats have been read from disk. */
  loaded: boolean;
  /** Most recently active first. */
  conversations: Conversation[];
  /** Null while on a fresh, still empty chat. */
  active: Conversation | null;
  select: (id: string | null) => void;
  /** Opens the new conversation and returns its id. */
  create: (firstPrompt: string) => string;
  append: (conversationId: string, message: Message) => void;
  /** Swaps a message in place, keeping its position in the chat. */
  replace: (conversationId: string, messageId: string, message: Message) => void;
  updateMeme: (conversationId: string, messageId: string, patch: Partial<Caption>) => void;
  remove: (conversationId: string) => void;
}

const ConversationsContext = createContext<ConversationsValue | null>(null);

export function ConversationsProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    loadConversations<Conversation>().then((saved) => {
      setConversations(saved);
      setLoaded(true);
    });
  }, []);

  // Debounced: generating a meme fires several updates in a row.
  useEffect(() => {
    if (!loaded) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveConversations(conversations), SAVE_DEBOUNCE_MS);
  }, [conversations, loaded]);

  const edit = useCallback((id: string, change: (c: Conversation) => Conversation) => {
    setConversations((all) => all.map((c) => (c.id === id ? change(c) : c)));
  }, []);

  const create = useCallback((firstPrompt: string) => {
    const now = Date.now();
    const conversation: Conversation = {
      id: newId(),
      title: titleFromPrompt(firstPrompt),
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    setConversations((all) => [conversation, ...all]);
    setActiveId(conversation.id);
    return conversation.id;
  }, []);

  const append = useCallback(
    (conversationId: string, message: Message) =>
      edit(conversationId, (c) => ({ ...c, updatedAt: Date.now(), messages: [...c.messages, message] })),
    [edit]
  );

  const replace = useCallback(
    (conversationId: string, messageId: string, message: Message) =>
      edit(conversationId, (c) => ({
        ...c,
        updatedAt: Date.now(),
        messages: c.messages.map((m) => (m.id === messageId ? message : m)),
      })),
    [edit]
  );

  const updateMeme = useCallback<ConversationsValue['updateMeme']>(
    (conversationId, messageId, patch) =>
      edit(conversationId, (c) => ({
        ...c,
        messages: c.messages.map((m) => (m.id === messageId && isMemeMessage(m) ? { ...m, ...patch } : m)),
      })),
    [edit]
  );

  // File deletion stays out of the state updater: updaters must be pure, and
  // Strict Mode runs them twice.
  const remove = useCallback(
    (conversationId: string) => {
      conversations
        .find((c) => c.id === conversationId)
        ?.messages.filter(isMemeMessage)
        .forEach((m) => deleteMemeImage(m.imageFile));
      setConversations((all) => all.filter((c) => c.id !== conversationId));
      setActiveId((id) => (id === conversationId ? null : id));
    },
    [conversations]
  );

  const value = useMemo<ConversationsValue>(() => {
    const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
    return {
      loaded,
      conversations: sorted,
      active: conversations.find((c) => c.id === activeId) ?? null,
      select: setActiveId,
      create,
      append,
      replace,
      updateMeme,
      remove,
    };
  }, [conversations, activeId, loaded, create, append, replace, updateMeme, remove]);

  return <ConversationsContext.Provider value={value}>{children}</ConversationsContext.Provider>;
}

export function useConversations(): ConversationsValue {
  const value = useContext(ConversationsContext);
  if (!value) throw new Error('useConversations must be used inside ConversationsProvider');
  return value;
}
