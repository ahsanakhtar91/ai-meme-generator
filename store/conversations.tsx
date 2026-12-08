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
import {
  deleteMemeImage,
  loadConversations,
  saveConversations,
} from '../utils/storage';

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
  /** File name in the memes folder; see memeImageUri. */
  imageFile: string;
  topText: string;
  bottomText: string;
  /** What the picture shows; kept so a variation can redraw it. */
  scene: string;
  /** The user's request that produced this meme, and the meme it followed up on. */
  request: string;
  previous?: PreviousMeme;
  createdAt: number;
}

export interface ErrorMessage {
  id: string;
  role: 'assistant';
  kind: 'error';
  text: string;
  /** The request that failed, so it can be retried. */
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

/** A short chat title from the first prompt: "Create a meme about Monday mornings." → "Monday mornings". */
export function titleFromPrompt(prompt: string): string {
  const topic = prompt
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(please\s+)?(create|make|generate|give me|write)\s+(me\s+)?(a\s+|an\s+)?(funny\s+)?(meme|memes)\s*(about|on|for|of)?\s*/i, '')
    .replace(/[.!?]+$/, '');
  const title = topic || prompt.trim();
  const capitalized = title.charAt(0).toUpperCase() + title.slice(1);
  return capitalized.length > 40 ? `${capitalized.slice(0, 39).trimEnd()}…` : capitalized;
}

/** The newest meme of a conversation, which a follow-up like "make it funnier" refers to. */
export function lastMeme(conversation: Conversation | null): MemeMessage | undefined {
  return conversation?.messages.findLast((m): m is MemeMessage => m.role === 'assistant' && m.kind === 'meme');
}

interface ConversationsValue {
  /** False until saved conversations have been read from disk. */
  loaded: boolean;
  /** Newest activity first. */
  conversations: Conversation[];
  /** The open conversation; null for a new, still empty chat. */
  active: Conversation | null;
  select: (id: string | null) => void;
  /** Starts a conversation, opens it and returns its id. */
  create: (firstPrompt: string) => string;
  append: (conversationId: string, message: Message) => void;
  /** Swaps a message for another one in the same place. */
  replace: (conversationId: string, messageId: string, message: Message) => void;
  updateMeme: (conversationId: string, messageId: string, patch: Partial<Pick<MemeMessage, 'topText' | 'bottomText'>>) => void;
  remove: (conversationId: string) => void;
}

const ConversationsContext = createContext<ConversationsValue | null>(null);

const memeImages = (messages: Message[]) =>
  messages.flatMap((m) => (m.role === 'assistant' && m.kind === 'meme' ? [m.imageFile] : []));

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

  // Write changes to disk, batched so a burst of updates is one write.
  useEffect(() => {
    if (!loaded) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveConversations(conversations), 300);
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
        messages: c.messages.map((m) =>
          m.id === messageId && m.role === 'assistant' && m.kind === 'meme' ? { ...m, ...patch } : m
        ),
      })),
    [edit]
  );

  const remove = useCallback((conversationId: string) => {
    setConversations((all) => {
      const removed = all.find((c) => c.id === conversationId);
      if (removed) memeImages(removed.messages).forEach(deleteMemeImage);
      return all.filter((c) => c.id !== conversationId);
    });
    setActiveId((id) => (id === conversationId ? null : id));
  }, []);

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
