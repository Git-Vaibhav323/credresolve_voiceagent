"""
Optional full Speech-to-Speech Pipeline
----------------------------------------
This module provides the _complete_ voice loop:

  1. Play TTS audio through the system speaker
  2. Record microphone input until silence
  3. Transcribe via ASR

This is offered as an OPTIONAL demonstration mode toggled by
`use_audio_pipeline=True` in the config.  The core multi-agent demo uses
direct text handoff (faster, more reliable, no mic required).

Requires extra system dependencies:
  pip install sounddevice soundfile numpy

If those libraries are not installed, the pipeline degrades gracefully
to silent mode.
"""

from __future__ import annotations

import asyncio
import io
import logging
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)

# ── Optional imports (non-fatal if absent) ───────────────────────────────────
try:
    import numpy as np
    import sounddevice as sd
    import soundfile as sf
    _AUDIO_AVAILABLE = True
except ImportError:
    _AUDIO_AVAILABLE = False
    logger.info(
        "sounddevice / soundfile not installed – full audio pipeline disabled. "
        "Using direct text handoff instead."
    )


class AudioPipeline:
    """
    Wraps playback and recording for the optional real microphone loop.
    Call is_available() before use.
    """

    SAMPLE_RATE = 22050
    CHANNELS = 1
    SILENCE_THRESHOLD = 0.01    # RMS below this → considered silence
    SILENCE_DURATION = 1.5      # seconds of silence before stopping recording
    MAX_RECORD_SECONDS = 30

    @staticmethod
    def is_available() -> bool:
        return _AUDIO_AVAILABLE

    async def play_audio_file(self, path: Path) -> float:
        """
        Play a WAV file through the default output device.
        Returns actual playback duration in seconds.
        """
        if not _AUDIO_AVAILABLE:
            logger.debug("Audio unavailable – skip playback of %s", path.name)
            return 0.0

        def _play() -> float:
            data, sr = sf.read(str(path), dtype="float32")
            duration = len(data) / sr
            sd.play(data, sr)
            sd.wait()
            return duration

        loop = asyncio.get_event_loop()
        duration = await loop.run_in_executor(None, _play)
        logger.debug("Played audio: %s (%.1fs)", path.name, duration)
        return duration

    async def record_until_silence(self) -> bytes:
        """
        Record from the default microphone until sustained silence.
        Returns raw WAV bytes.
        """
        if not _AUDIO_AVAILABLE:
            return b""

        def _record() -> bytes:
            frames: list = []
            silent_frames = 0
            frame_duration = 0.1  # 100ms chunks
            frame_samples = int(AudioPipeline.SAMPLE_RATE * frame_duration)
            silence_frames_needed = int(
                AudioPipeline.SILENCE_DURATION / frame_duration
            )
            max_frames = int(AudioPipeline.MAX_RECORD_SECONDS / frame_duration)

            stream = sd.InputStream(
                samplerate=AudioPipeline.SAMPLE_RATE,
                channels=AudioPipeline.CHANNELS,
                dtype="float32",
            )
            with stream:
                for _ in range(max_frames):
                    chunk, _ = stream.read(frame_samples)
                    frames.append(chunk.copy())
                    rms = float(np.sqrt(np.mean(chunk ** 2)))
                    if rms < AudioPipeline.SILENCE_THRESHOLD:
                        silent_frames += 1
                    else:
                        silent_frames = 0
                    if silent_frames >= silence_frames_needed and len(frames) > silence_frames_needed:
                        break

            if not frames:
                return b""

            audio_np = np.concatenate(frames, axis=0)
            buf = io.BytesIO()
            sf.write(buf, audio_np, AudioPipeline.SAMPLE_RATE, format="WAV")
            return buf.getvalue()

        loop = asyncio.get_event_loop()
        wav_bytes = await loop.run_in_executor(None, _record)
        logger.debug("Recorded %d bytes of audio", len(wav_bytes))
        return wav_bytes
