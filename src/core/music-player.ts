import workletSource from 'virtual:music-worklet';
import { isMuted, onMuteChange } from './audio';

class MusicPlayer {
  audioContext: AudioContext | undefined;
  musicGain: GainNode | undefined;
  musicProcessorNode: AudioWorkletNode | undefined;
  isPlaying = false;
  private moduleLoaded = false;
  private starting = false;

  constructor() {
    onMuteChange((muted) => {
      if (this.musicGain && this.audioContext) {
        this.musicGain.gain.setValueAtTime(muted ? 0 : 1, this.audioContext.currentTime);
      }
    });
  }

  async start() {
    if (this.starting) return;
    this.starting = true;
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;

      if (!this.audioContext || this.audioContext.state === 'closed') {
        this.audioContext = new Ctor();
        this.musicGain = this.audioContext.createGain();
        this.musicGain.gain.value = isMuted() ? 0 : 1;
        this.musicGain.connect(this.audioContext.destination);
        this.moduleLoaded = false;
        this.musicProcessorNode = undefined;
      }

      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      if (!this.audioContext.audioWorklet) return;

      if (!this.moduleLoaded) {
        const blob = new Blob([workletSource], { type: 'application/javascript' });
        const blobUrl = URL.createObjectURL(blob);
        try {
          await this.audioContext.audioWorklet.addModule(blobUrl);
          this.moduleLoaded = true;
        } finally {
          URL.revokeObjectURL(blobUrl);
        }
      }

      if (!this.musicProcessorNode) {
        this.musicProcessorNode = new AudioWorkletNode(this.audioContext, 'mp');
        this.musicProcessorNode.connect(this.musicGain!);
      }

      this.musicProcessorNode.port.postMessage(3); // Reset Bolero sequence cleanly for new run
      this.musicGain!.gain.setValueAtTime(isMuted() ? 0 : 1, this.audioContext.currentTime);
      this.isPlaying = true;
    } catch {
      // Fail softly if AudioWorklet is unavailable in headless/restricted contexts
      this.isPlaying = false;
    } finally {
      this.starting = false;
    }
  }

  startMelody() {
    this.musicProcessorNode?.port.postMessage(0);
  }

  pause() {
    this.musicProcessorNode?.port.postMessage(1);
  }

  unpause() {
    if (this.audioContext?.state === 'suspended') {
      this.audioContext.resume().catch(() => undefined);
    }
    this.musicProcessorNode?.port.postMessage(2);
  }

  stop() {
    if (this.isPlaying) {
      this.musicProcessorNode?.port.postMessage(1);
      this.isPlaying = false;
    }
  }
}

export default new MusicPlayer();
