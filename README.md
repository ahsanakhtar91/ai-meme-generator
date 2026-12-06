# AI Meme Generator

A **React Native** mobile app that generates memes using **on-device AI inference** (**Local AI**) powered by **Meta's ExecuTorch** runtime (`react-native-executorch` lib). Combines **Llama 3.2 LLM** for text generation and **SDXS** (a fast, single-step Stable Diffusion model) for image generation - all running locally on **iOS** and **Android**. No cloud APIs, runs fully offline, privacy-first.

<p align="center">
  <img height="350" alt="Loading Screen" src="https://github.com/user-attachments/assets/1eadac66-6e3c-41c6-a820-d1fecf202815" />
  <img height="350" alt="Home Screen" src="https://github.com/user-attachments/assets/df6dffd1-19fb-4b8d-aea4-bb9f3a55001f" />
  <img height="350" alt="Generating Meme" src="https://github.com/user-attachments/assets/4a12f9a5-1969-4fca-b504-1343c67cfc63" />
  <img height="350" alt="Generated Meme 1" src="https://github.com/user-attachments/assets/507a28f0-ccfe-48d9-98d2-cef68c70394b" />
  <img height="350" alt="Generated Meme 2" src="https://github.com/user-attachments/assets/21086ec0-316d-42b7-a69b-3b0b535501ac" />
</p>

## Features

- **On-Device AI Inference** - All AI models run locally on your device for privacy and offline capability
- **AI Text Generation** - Uses Llama 3.2 1B (SpinQuant) to generate witty meme captions based on your prompt
- **AI Image Generation** - Uses SDXS-512 DreamShaper (single-step Stable Diffusion) to create meme images directly on your phone
- **Chat Interface** - Simple conversational UI to describe your meme idea and get instant results
- **Cross-Platform** - Works on both iOS and Android

## How It Works

1. **Describe your meme** - Enter a prompt describing the meme you want to create
2. **AI generates text** - Llama 3.2 writes the top and bottom text, plus a short description of the picture
3. **AI generates image** - SDXS draws that picture in a single diffusion step
4. **View your meme** - The generated image is displayed with the AI-generated captions overlaid

## Tech Stack

- **React Native 0.88** with **Expo SDK 58**
- **[react-native-executorch](https://github.com/software-mansion/react-native-executorch)** 0.11 - On-device AI inference
- **Llama 3.2 1B SpinQuant** - Text generation model
- **SDXS-512 DreamShaper** - Single-step text-to-image model
- **TypeScript** for type safety

## Prerequisites

- Node.js 20+
- Yarn
- Xcode (for iOS development; iOS 17+ device or simulator)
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

On first launch, the app downloads the AI models (several hundred MB). This is a one-time download - subsequent launches will use the cached models. A loading spinner shows the download progress for both the text and image models.

## Architecture

```
app/
├── index.tsx          # Main screen with chat UI and AI integration
├── _layout.tsx        # App navigation layout
components/
├── ImageMessages.tsx  # Chat message list for meme display
├── ImageMessageItem.tsx # Individual meme message component
├── Spinner.tsx        # Loading indicator with download progress
utils/
├── memeText.ts        # Parses the LLM reply into top/bottom text and a scene
├── png.ts             # Encodes generated pixels to PNG for display
```

## License

MIT