// Static data banks for the Prompt Builder

export const MODELS = [
  { id: 'claude-opus-4-7', label: 'Claude Opus 4.7 (Max Reasoning)' },
  { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
  { id: 'gemini-3-1-pro', label: 'Gemini 3.1 Pro (High Thinking)' },
  { id: 'gemini-3-flash', label: 'Gemini 3 Flash' },
  { id: 'gemini-3-1-flash-lite', label: 'Gemini 3.1 Flash Lite' },
  { id: 'deepseek-chat', label: 'DeepSeek V3 Chat' },
  { id: 'deepseek-reasoner', label: 'DeepSeek R1 Reasoner' },
];

export const DEEPSEEK_MODELS = ['deepseek-chat', 'deepseek-reasoner'];

export const GENRE_SUGGESTIONS = [
  'Ska-punk', 'Djent progressive metal', 'Brasscore fusion',
  'Hardcore punk', 'Post-rock', 'Doom metal', 'Math rock',
  'Cinematic orchestral', 'Dark synthwave', 'Industrial hip-hop',
  'Folk-punk Québécois', 'Noise rock', 'Blackened hardcore',
  'Psychedelic stoner', 'Trip-hop', 'Drum & bass'
];

export function bpmDescriptor(bpm) {
  if (bpm < 70) return 'Slow Ballad / Ambient / Doom';
  if (bpm < 90) return 'Downtempo / Hip-hop / Reggae';
  if (bpm < 110) return 'Mid-tempo Rock / Pop';
  if (bpm < 130) return 'Upbeat Pop / Indie';
  if (bpm < 150) return 'Punk Rock / Ska-punk / EDM';
  if (bpm < 180) return 'Hardcore / D-beat / Drum & Bass';
  return 'Blast Beats / Speed Metal / Gabber';
}

export const STRUCTURE_PRESETS = [
  {
    id: 'standard_pop',
    label: 'Standard Pop',
    value: '[Verse] → [Chorus] → [Verse] → [Bridge] → [Chorus]'
  },
  {
    id: 'cinematic_arc',
    label: 'Cinematic Arc',
    value: '[Intro] → [Minimalist Breakdown] → [Slow Build] → [Peak] → [Resolution]'
  },
  {
    id: 'haf_punk',
    label: 'HAF Punk/Ska',
    value: '[Focused Performance] → [Build-up] → [Anthemic Peak] → [Minimalist Breakdown]'
  }
];

export const TAG_GROUPS = {
  tempo: {
    label: 'Tempo / Meter & Feel',
    sections: {
      'Time Signatures': ['4/4 Standard', '3/4 Waltz feel', '6/8 Halftime', '7/4 Odd meter', '5/4 Asymmetric', '12/8 Shuffle'],
      'Groove & Pocket': ['In the pocket', 'Behind the beat', 'Rubato', 'Syncopated', 'Laid back', 'Driving'],
      'Energy Flow': ['Accelerando', 'Ritardando', 'Heavy groove', 'Sluggish/Dragging', 'Relentless', 'Breathing dynamics'],
      'Drum Patterns': ['Four-on-the-floor', 'D-beat', 'Blast beats', 'Syncopated clave', 'Half-time breakdown', 'Tribal toms']
    }
  },
  vocals: {
    label: 'Vocal Direction',
    sections: {
      'Female': ['Ethereal soprano', 'Smoky alto', 'Rauque contralto', 'Belting mezzo', 'Whisper-close'],
      'Male': ['Baryton rauque joual', 'Deep husky timbre', 'Screamo shriek', 'Crooner baritone', 'Spoken word'],
      'Ensembles': ['Duet', 'Gospel Choir', 'Layered Harmonies', 'Gang vocals', 'Call-and-response'],
      'Style / FX': ['Vocoder', 'No Autotune', 'Natural grain', 'Instrumental only', 'Megaphone filter', 'Reverb-drenched']
    }
  },
  instruments: {
    label: 'Instruments & Texture',
    sections: {
      'Percussion': ['Analog 808s', 'Acoustic kit', 'Marching snares', 'Glass bottles', 'Tribal djembe'],
      'Synths': ['Moog bass', 'Prophet-5 pad', 'FM bells', 'Modular bleeps', 'Analog warmth'],
      'Guitars': ['Telecaster clean', '8-string baritone', 'Fuzz Big Muff', 'Acoustic fingerpicking', 'Surf twang'],
      'Bass': ['P-Bass thumping', 'Rickenbacker grind', 'Sub-bass 808', 'Upright jazz', 'Fretless slide'],
      'Brass / Winds': ['Sousaphone', 'Serpent baroque', 'Baritone sax', 'Muted trumpet', 'Bass clarinet'],
      'Strings': ['Cello drone', 'Pizzicato violins', 'Viola da gamba', 'String quartet', 'Shimmering harp'],
      'Ambience & Textures': ['Vinyl crackle', 'Analog synth', 'Concert hall reverb', 'Tape saturation', 'Field recordings', 'Room tone']
    }
  },
  mix: {
    label: 'Mix / Mastering',
    sections: {
      'Output': ['High-fidelity 44.1kHz stereo', 'Vintage analog warmth', 'Wall of Sound', 'Lo-fi cassette', 'Dry & close-mic\'d', 'Wide panoramic'],
    }
  }
};