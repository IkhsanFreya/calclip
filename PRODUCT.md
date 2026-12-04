# Product

## Register
product

## Users
Indonesian content creators, video editors, podcasters, streamers, and academic reviewers running CalClip.IN (Clip.in) locally on Windows (native launcher or localhost web interface) to repurpose horizontal long-form video into vertical 9:16 content.

## Product Purpose
Provide a privacy-first, local-first desktop studio combining:
1. Automated 16:9 to 9:16 video clipping (`yt-dlp`, `FFmpeg`, `Silero VAD`, `faster-whisper`, heuristic/LLM moment selection, `YuNet` 5-landmark face tracking, and `KalmanFilterLinear2D` camera stabilization).
2. Script-to-motion vertical explainer generation (`Edge-TTS` neural Indonesian speech synthesis + `Remotion` 9:16 video composition).

## Brand Personality
- **3-Word Personality:** Precise, Calm, Dependable
- **Voice & Tone:** Clear Indonesian workstation prose — direct, functional labels without marketing superlatives or filler hype.

## Anti-references
- Generic AI SaaS landing chrome (spinning conic rainbow borders, floating sparkle particles, aurora blobs, fake metrics, `BETA` capsule stickers).
- Multi-accent patchwork interfaces where different screens adopt conflicting colors (e.g., mixed orange, violet, amber, and cyan across settings vs editor).
- Low-contrast gray-on-dark micro text that fails WCAG AA readability.

## Design Principles
1. **Earned Studio Familiarity:** Organize navigation, timelines, sliders, and configuration panels like a dedicated post-production tool where controls stay out of the media's way.
2. **One Unified Surface Grammar:** Every workspace view (`Beranda`, `Klip`, `Motion`, `Riwayat`, `Pengaturan AI`) shares identical surface hierarchy, radii, border hairlines, and one disciplined primary accent.
3. **Asymmetric Hierarchy Over Uniform Clones:** Group primary launches, recent projects, and telemetry using content-driven proportions rather than identical stacked icon cards.
4. **Honest & Resilient States:** Provide clear empty, loading, error, disabled, keyboard-focused, and light/dark theme states grounded in real backend endpoints.

## Accessibility & Inclusion
- **WCAG AA Compliance:** Maintain >= 4.5:1 contrast for body copy and >= 3:1 for headings, icons, control boundaries, and focus outlines across both Dark (Obsidian) and Light (Daylight) modes.
- **Keyboard & Motion Accessibility:** Visible `:focus-visible` outlines on every interactive control, unrestricted viewport zoom, and `@media (prefers-reduced-motion: reduce)` support.
