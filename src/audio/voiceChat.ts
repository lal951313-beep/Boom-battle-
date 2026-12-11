import { soundEngine } from './soundEngine';

export interface VoiceStatus {
  micGranted: boolean;
  micError: string | null;
  active: boolean;
  speaking: boolean;
  level: number;
  lastCallout: { sender: string; text: string; at: number } | null;
}

export function shouldRequestMicrophoneCapture(params: {
  inMatch: boolean;
  voiceEnabled: boolean;
  inGroup: boolean;
}): boolean {
  return Boolean(params.inMatch && params.voiceEnabled && params.inGroup);
}

class VoiceChatManager {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private loopbackGain: GainNode | null = null;
  private dataArray: Uint8Array<ArrayBuffer> | null = null;
  private rafId = 0;

  private micGranted = false;
  private micError: string | null = null;
  private pttHeld = false;
  private pushToTalk = true;
  private muted = false;
  private loopback = false;
  private enabled = false;
  private level = 0;
  private voiceVolume = 0.85;
  private lastCallout: { sender: string; text: string; at: number } | null = null;
  private listeners = new Set<(status: VoiceStatus) => void>();

  public subscribe(cb: (status: VoiceStatus) => void): () => void {
    this.listeners.add(cb);
    cb(this.getStatus());
    return () => {
      this.listeners.delete(cb);
    };
  }

  public getStatus(): VoiceStatus {
    const active = this.enabled && !this.muted && (!this.pushToTalk || this.pttHeld);
    return {
      micGranted: this.micGranted,
      micError: this.micError,
      active,
      speaking: active && (this.level > 0.06 || this.pttHeld),
      level: active ? this.level : 0,
      lastCallout: this.lastCallout,
    };
  }

  private emit() {
    const snap = this.getStatus();
    this.listeners.forEach((cb) => cb(snap));
  }

  public async enableMic(loopback: boolean): Promise<boolean> {
    this.enabled = true;
    this.loopback = loopback;
    this.micError = null;
    if (this.stream) {
      this.updateLoopback();
      this.emit();
      return true;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.micGranted = false;
      this.micError = 'Microfone indisponível neste navegador';
      this.emit();
      return false;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      const source = this.audioCtx.createMediaStreamSource(this.stream);

      // Radio bandpass filter for authentic squad voice feel
      const filter = this.audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      filter.Q.value = 0.85;

      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.dataArray = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.loopbackGain = this.audioCtx.createGain();
      this.loopbackGain.gain.value = 0;

      source.connect(this.analyser);
      source.connect(filter);
      filter.connect(this.loopbackGain);
      this.loopbackGain.connect(this.audioCtx.destination);

      this.micGranted = true;
      this.micError = null;
      this.startMeter();
      this.updateLoopback();
      this.emit();
      return true;
    } catch {
      this.micGranted = false;
      this.micError = 'Permissão de microfone negada (rádio tático ativo)';
      this.emit();
      return false;
    }
  }

  public disableMic() {
    this.enabled = false;
    this.level = 0;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.loopbackGain = null;
    this.micGranted = false;
    this.emit();
  }

  public configure(opts: {
    enabled: boolean;
    pushToTalk: boolean;
    muted: boolean;
    loopback: boolean;
    allowMicCapture?: boolean;
  }) {
    this.pushToTalk = opts.pushToTalk;
    this.muted = opts.muted;
    this.loopback = opts.loopback;
    const shouldCapture = shouldRequestMicrophoneCapture({
      inMatch: Boolean(opts.allowMicCapture),
      voiceEnabled: opts.enabled,
      inGroup: true,
    });
    if (shouldCapture && !this.enabled) {
      void this.enableMic(opts.loopback);
    } else if (!shouldCapture && this.enabled) {
      this.disableMic();
    } else {
      this.updateLoopback();
      this.emit();
    }
  }

  public setPushToTalkHeld(held: boolean) {
    if (this.pttHeld === held) return;
    this.pttHeld = held;
    if (held && this.enabled && !this.muted) {
      soundEngine.playRadioChirp();
    }
    this.updateLoopback();
    this.emit();
  }

  public setVoiceVolume(v: number) {
    this.voiceVolume = Math.max(0, Math.min(1, v));
    this.updateLoopback();
  }

  private updateLoopback() {
    if (!this.loopbackGain || !this.audioCtx) return;
    const active = this.enabled && !this.muted && this.loopback && (!this.pushToTalk || this.pttHeld);
    this.loopbackGain.gain.setTargetAtTime(active ? 0.6 * this.voiceVolume : 0, this.audioCtx.currentTime, 0.03);
  }

  private startMeter() {
    const sample = () => {
      if (!this.analyser || !this.dataArray) return;
      this.analyser.getByteTimeDomainData(this.dataArray);
      let sum = 0;
      for (let i = 0; i < this.dataArray.length; i++) {
        const v = (this.dataArray[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / this.dataArray.length);
      this.level = Math.min(1, rms * 4.5);
      this.emit();
      this.rafId = requestAnimationFrame(sample);
    };
    this.rafId = requestAnimationFrame(sample);
  }

  public sendSquadCallout(sender: string, text: string, allyReply?: { sender: string; text: string }) {
    soundEngine.playRadioChirp();
    this.lastCallout = { sender, text, at: Date.now() };
    this.emit();

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'pt-BR';
        utter.rate = 1.12;
        utter.pitch = 1.05;
        utter.volume = 0.75 * this.voiceVolume;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore speech synthesis restrictions
      }
    }

    if (allyReply) {
      window.setTimeout(() => {
        soundEngine.playRadioChirp();
        this.lastCallout = { sender: allyReply.sender, text: allyReply.text, at: Date.now() };
        this.emit();
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          try {
            const replyUtter = new SpeechSynthesisUtterance(allyReply.text);
            replyUtter.lang = 'pt-BR';
            replyUtter.rate = 1.1;
            replyUtter.pitch = 0.92;
            replyUtter.volume = 0.65 * this.voiceVolume;
            window.speechSynthesis.speak(replyUtter);
          } catch {
            // ignore
          }
        }
      }, 1350);
    }
  }
}

export const voiceChat = new VoiceChatManager();
