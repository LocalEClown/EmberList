import { useCallback, useEffect, useRef, useState } from 'react';
import type { ParsedVoiceResponse, TodoBoard } from '../types/todo';

export type VoiceStatus = 'idle' | 'listening' | 'processing' | 'success' | 'error';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface WindowWithSpeech extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

interface UseVoiceCaptureOptions {
  existingLists: TodoBoard[];
  targetBoardId: string | null;
  onListParsed: (result: ParsedVoiceResponse) => Promise<void> | void;
}

export function useVoiceCapture({
  existingLists,
  targetBoardId,
  onListParsed,
}: UseVoiceCaptureOptions) {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [transcript, setTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastSummary, setLastSummary] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const transcriptRef = useRef('');
  const shouldProcessOnStopRef = useRef(false);

  const parseWithServer = useCallback(
    async (payload: { transcript?: string; audioBase64?: string; mimeType?: string }) => {
      setStatus('processing');
      setErrorMessage(null);
      try {
        const response = await fetch('/api/voice/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            existingLists: existingLists.map((b) => ({ id: b.id, title: b.title })),
            targetBoardId,
          }),
        });
        const data = (await response.json()) as ParsedVoiceResponse & { error?: string };
        if (!response.ok) {
          throw new Error(data.error || 'Voice parsing failed. Please try again.');
        }

        setTranscript(data.transcript);
        setLastSummary(data.summary);
        await onListParsed(data);
        setStatus('success');
        return data;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to parse voice command.';
        setErrorMessage(msg);
        setStatus('error');
        return null;
      }
    },
    [existingLists, targetBoardId, onListParsed]
  );

  const stopListening = useCallback((processResult = true) => {
    shouldProcessOnStopRef.current = processResult;

    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      if (!processResult) {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
      }
      try {
        rec.stop();
      } catch {
        // Ignore already-stopped recognition
      }
      if (!processResult) setStatus('idle');
      return;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        setStatus('idle');
      }
      return;
    }

    if (!processResult) setStatus('idle');
  }, []);

  const startAudioRecorderFallback = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatus('idle');
      setErrorMessage(
        'Microphone speech recognition is unavailable in this browser. Type your spoken command below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;
      shouldProcessOnStopRef.current = true;
      setStatus('listening');
      setErrorMessage(null);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaRecorderRef.current = null;
        if (!shouldProcessOnStopRef.current || audioChunksRef.current.length === 0) {
          setStatus('idle');
          return;
        }
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          const base64 = result.includes(',') ? result.split(',')[1] : '';
          if (base64) {
            void parseWithServer({
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
            });
          } else {
            setStatus('idle');
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
    } catch {
      if (!shouldProcessOnStopRef.current) return;
      setStatus('error');
      setErrorMessage(
        'Microphone permission was denied or no mic was found. You can still type a voice command below.'
      );
    }
  }, [parseWithServer]);

  const startListening = useCallback(() => {
    setErrorMessage(null);
    setLastSummary(null);
    setTranscript('');
    transcriptRef.current = '';

    const win = window as WindowWithSpeech;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const recognition = new SpeechRec();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = navigator.language || 'en-US';
        recognitionRef.current = recognition;
        shouldProcessOnStopRef.current = true;
        setStatus('listening');

        recognition.onresult = (event) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript;
          }
          transcriptRef.current = combined.trim();
          setTranscript(combined.trim());
        };

        recognition.onerror = (event) => {
          recognitionRef.current = null;
          if (!shouldProcessOnStopRef.current || event.error === 'aborted') {
            return;
          }
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setErrorMessage(
              'Microphone access is blocked. Allow microphone permission or type a command below.'
            );
            setStatus('error');
          } else if (event.error === 'no-speech') {
            setErrorMessage('No speech heard yet. Tap Start Microphone or type your command below.');
            setStatus('idle');
          } else {
            void startAudioRecorderFallback();
          }
        };

        recognition.onend = () => {
          recognitionRef.current = null;
          const spoken = transcriptRef.current.trim();
          if (shouldProcessOnStopRef.current && spoken.length > 0) {
            void parseWithServer({ transcript: spoken });
          } else {
            setStatus((prev) => (prev === 'listening' ? 'idle' : prev));
          }
        };

        recognition.start();
        return;
      } catch {
        // Fall through to audio recorder fallback
      }
    }

    void startAudioRecorderFallback();
  }, [parseWithServer, startAudioRecorderFallback]);

  const submitCommandText = useCallback(
    async (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return null;
      stopListening(false);
      setTranscript(cleaned);
      return parseWithServer({ transcript: cleaned });
    },
    [stopListening, parseWithServer]
  );

  const reset = useCallback(() => {
    stopListening(false);
    setTranscript('');
    setErrorMessage(null);
    setLastSummary(null);
    setStatus('idle');
  }, [stopListening]);

  useEffect(() => {
    return () => {
      stopListening(false);
    };
  }, [stopListening]);

  return {
    status,
    transcript,
    errorMessage,
    lastSummary,
    startListening,
    stopListening,
    submitCommandText,
    reset,
  };
}
