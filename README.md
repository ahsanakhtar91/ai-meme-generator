# AI Meme Generator

A **React Native** mobile app that generates memes using **on-device AI inference** (**Local AI**) powered by **Meta's ExecuTorch** runtime (`react-native-executorch` lib). Combines the **Gemma 4** LLM for text generation and **SDXS** (a fast, single-step Stable Diffusion model) for image generation - all running locally on **iOS** and **Android**. No cloud APIs, runs fully offline, privacy-first.

**▶️ [Watch the Demo Video](https://youtu.be/Jy1LSnRUuKM)** (1.5 min)

<p align="center">
  <a href="https://youtu.be/Jy1LSnRUuKM">
    <img width="800" alt="Watch the AI Meme Generator demo on YouTube" src="docs/demo.gif" />
  </a>
</p>

<p align="center">
  <img height="400" alt="Loading Models" src="https://github.com/user-attachments/assets/c96a9c65-9e69-41ba-bfd1-5070187bbfd9" />
  <img height="400" alt="Home Screen" src="https://github.com/user-attachments/assets/7efc9afa-47fd-44f4-8512-cc066736fc59" />
  <img height="400" alt="Typing a topic" src="https://github.com/user-attachments/assets/1cbf8d83-c502-4a56-b523-d138755d899e" />
  <img height="400" alt="Generating Meme 1" src="https://github.com/user-attachments/assets/3905e54d-25f2-4aa3-b625-897367f557cb" />
  <img height="400" alt="Generated Meme 1" src="https://github.com/user-attachments/assets/95d7f9ce-a8e5-4fc3-960c-8dddcdf1f7c3" />
  <img height="400" alt="Generated Meme 2 (with history)" src="https://github.com/user-attachments/assets/c3d0705a-fde0-41ae-b70a-7d43797111b0" />
  <img height="400" alt="Sidebar (preserved chats)" src="https://github.com/user-attachments/assets/f59eb525-2251-4d64-8ca6-87abd6a3e16b" />
</p>

## Try It Out

Got an Android phone? Grab the app and start making memes, no setup needed.

**⬇️ [Download the APK](https://drive.google.com/file/d/1uPm2D3j8v1hFQvMok4iyTrXwcMchejUC/view)** (68 MB)

1. Open the file on your phone and allow the install when Android asks
2. Connect to Wi-Fi for the first launch: the AI models (about 3.5 to 4 GB) download once
3. Type a topic like "Monday mornings", then ask for changes like "make it funnier"
4. Save your favourites to your gallery or share them with friends 😄

After that first download, it all runs on your phone, even offline. Works on 64-bit phones with Android 8.0 or newer.

## Features

- **On-Device AI Inference** - All AI models run locally on your device for privacy and offline capability
- **AI Text Generation** - Uses Gemma 4 E2B to write short, witty meme captions based on your prompt; captions that just repeat the prompt or run too long are regenerated
- **AI Image Generation** - Uses SDXS-512 DreamShaper (single-step Stable Diffusion) to create meme images directly on your phone
- **Chat Interface** - Ask for a meme, then follow up ("make it funnier", "now about cats") in the same chat
- **Meme Actions** - Regenerate, edit the caption, draw a new picture for the same caption, save to Photos or share
- **Conversation History** - Earlier chats and their memes are kept on the device and can be reopened from the side menu
- **Cross-Platform** - Works on both iOS and Android

## How It Works

1. **Describe your meme** - Type a topic or pick a suggestion; later messages can ask for changes to the last meme
2. **AI generates text** - Gemma 4 fills in a classic meme format (Expectation / Reality, POV, Me / Also me, or setup / punchline) with up to 7 words per line, plus a short description of the picture
3. **AI generates image** - SDXS draws that picture as a photo in a single diffusion step
4. **View your meme** - The generated image is displayed with the captions overlaid, shrunk to fit two lines so most of the picture stays visible

## Tech Stack

- **React Native 0.88** with **Expo SDK 58**
- **[react-native-executorch](https://github.com/software-mansion/react-native-executorch)** 0.11 - On-device AI inference
- **Gemma 4 E2B** (Google) - Text generation model
- **SDXS-512 DreamShaper** - Single-step text-to-image model
- **TypeScript** for type safety

## Prerequisites

- Node.js 22.13+ (or 24.3+)
- Yarn
- Xcode (for iOS development; iOS 17+ device or simulator — on Xcode 27, simulators open in Device Hub)
- Android Studio (for Android development; Android 8.0 / API 26+)

Expo Go is not supported: the app uses native modules, so it runs as a development build (`expo run:ios` / `expo run:android`).

## Installation

Install dependencies:

```bash
yarn
```

## Running the App

### iOS

```bash
yarn expo run:ios
```

### Android

```bash
yarn expo run:android
```

## First Launch

On first launch, the app downloads the AI models (about 3.5 to 4 GB in total, so use Wi-Fi). This is a one-time download - subsequent launches will use the cached models. A loading spinner shows the download progress for both the text and image models.

## Architecture

```
app/
├── index.tsx              # Chat screen: sends requests, runs generation, handles meme actions
├── _layout.tsx            # Drawer navigation with the conversation history
components/
├── ChatHeader.tsx         # History button, title and new-chat button
├── ChatMessageList.tsx    # Messages, plus the in-progress meme
├── UserMessage.tsx        # The user's message bubble
├── AssistantMessage.tsx   # Text and error replies, with "Try again"
├── GeneratedMemeCard.tsx  # A meme with its actions; placeholder while generating
├── MemeCanvas.tsx         # The picture with captions (also what gets saved or shared)
├── MessageComposer.tsx    # Auto-growing input with send and stop
├── EmptyChatState.tsx     # Welcome screen with suggested prompts
├── ModelLoadingScreen.tsx # Download and load status of both models, with retry
├── ConversationDrawer.tsx # Conversation history
├── EditCaptionSheet.tsx   # Edits a meme's top and bottom text
├── GenerationIndicator.tsx, ImagePlaceholder.tsx, Toast.tsx, IconButton.tsx, icons.tsx
hooks/
├── useMemeEngine.ts       # Loads the models and turns a request into a caption and a picture
store/
├── conversations.tsx      # Conversations and messages, saved as JSON on the device
utils/
├── memePrompt.ts          # Meme formats, LLM examples, follow-up context and the image prompt
├── memeText.ts            # Parses and checks the LLM reply: top/bottom text and a scene
├── png.ts                 # Encodes generated pixels to PNG
├── storage.ts             # Stores meme images and conversations in the documents folder
├── shareMeme.ts           # Captures a meme with its captions to save or share
```

## License

MIT