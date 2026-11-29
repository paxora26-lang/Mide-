import React, { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Play,
  RotateCcw,
  Save,
  Smartphone,
  Monitor,
  Upload,
  Sparkles,
} from 'lucide-react';
import {
  CharacterAnimationsSettings,
  CharacterAnimationSpeed,
  CharacterAnimationType,
  CharacterHidingPosition,
  CharacterMascotConfig,
  CharacterPageId,
  CharacterSectionId,
} from '../../types/database';
import {
  CHARACTER_ANIMATION_TYPE_OPTIONS,
  CHARACTER_PAGE_OPTIONS,
  CHARACTER_POSITION_OPTIONS,
  CHARACTER_SECTION_OPTIONS,
  CHARACTER_SPEED_OPTIONS,
  DEFAULT_CHARACTER_ROSTER,
  inferRevealDirection,
  resolveCharacterAnimationsSettings,
} from '../../lib/characters/config';
import { PeekCharacter } from '../motion/PeekCharacter';

export interface CharacterAnimationsPanelProps {
  value?: CharacterAnimationsSettings;
  onSave: (next: CharacterAnimationsSettings) => Promise<boolean>;
  onUploadImage: (file: File, onComplete: (url: string) => void) => void;
  notify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const CharacterAnimationsPanel: React.FC<CharacterAnimationsPanelProps> = ({
  value,
  onSave,
  onUploadImage,
  notify,
}) => {
  const [draft, setDraft] = useState<CharacterAnimationsSettings>(() =>
    resolveCharacterAnimationsSettings(value)
  );
  const [selectedId, setSelectedId] = useState<string>(() => {
    const resolved = resolveCharacterAnimationsSettings(value);
    return resolved.characters[0]?.id || 'dslr-camera';
  });
  const [previewState, setPreviewState] = useState<'revealed' | 'hidden'>('revealed');
  const [previewReplayKey, setPreviewReplayKey] = useState(0);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  // Sync draft when persisted CMS value refreshes from Supabase (only when not editing unsaved draft)
  useEffect(() => {
    if (!dirty) {
      const next = resolveCharacterAnimationsSettings(value);
      setDraft(next);
      if (next.characters.length > 0 && !next.characters.some((c) => c.id === selectedId)) {
        setSelectedId(next.characters[0].id);
      }
    }
  }, [value, dirty, selectedId]);

  const selectedCharacter = useMemo(
    () => draft.characters.find((c) => c.id === selectedId) || draft.characters[0] || null,
    [draft.characters, selectedId]
  );

  const defaultMap = useMemo(
    () => new Map(DEFAULT_CHARACTER_ROSTER.map((c) => [c.id, c])),
    []
  );

  const updateCharacter = (id: string, patch: Partial<CharacterMascotConfig>) => {
    setDirty(true);
    setDraft((prev) => ({
      ...prev,
      characters: prev.characters.map((char) => {
        if (char.id !== id) return char;
        const nextPos = patch.hiding_position ?? char.hiding_position;
        return {
          ...char,
          ...patch,
          reveal_direction: patch.hiding_position
            ? inferRevealDirection(nextPos)
            : patch.reveal_direction ?? char.reveal_direction,
        };
      }),
    }));
  };

  const handleReplayPreview = () => {
    setPreviewState('hidden');
    setPreviewReplayKey((k) => k + 1);
    setTimeout(() => {
      setPreviewState('revealed');
    }, 320);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const ok = await onSave(draft);
      if (ok) {
        setDirty(false);
        notify('Character animations saved and published to Supabase');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setDirty(true);
    setDraft({
      global_enabled: true,
      characters: DEFAULT_CHARACTER_ROSTER.map((c) => ({ ...c })),
    });
    notify('Restored default Midecoys character placements (click Save to publish)', 'info');
  };

  return (
    <div className="space-y-5" data-testid="cms-character-animations-panel">
      {/* Global Control Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#F8FAFC] p-4 sm:p-5 rounded-2xl border border-zinc-200/80">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#141519]" />
            <h3 className="text-sm font-extrabold text-[#141519]">
              Interactive 3D Character Scroll Animations
            </h3>
          </div>
          <p className="text-xs text-zinc-500 max-w-xl">
            Manage Midecoys studio mascots that hide behind photographs and cards, peek out as
            visitors scroll into view, and retreat smoothly when they scroll away.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-zinc-200 text-xs font-extrabold text-[#141519] cursor-pointer select-none">
            <input
              type="checkbox"
              data-testid="character-global-toggle"
              checked={draft.global_enabled}
              onChange={(e) => {
                setDirty(true);
                setDraft((prev) => ({ ...prev, global_enabled: e.target.checked }));
              }}
              className="rounded accent-[#141519] w-4 h-4 cursor-pointer"
            />
            <span>{draft.global_enabled ? 'Animations Enabled' : 'All Animations Disabled'}</span>
          </label>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white border border-zinc-200 text-xs font-bold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            data-testid="save-character-animations-btn"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#141519] text-white text-xs font-extrabold hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save & Publish'}</span>
          </button>
        </div>
      </div>

      {/* Character Roster Selector Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {draft.characters.map((char) => {
          const isActive = selectedCharacter?.id === char.id;
          const sectionLabel =
            CHARACTER_SECTION_OPTIONS.find((s) => s.id === char.section)?.label || char.section;
          return (
            <button
              key={char.id}
              type="button"
              data-testid={`character-roster-btn-${char.id}`}
              onClick={() => {
                setSelectedId(char.id);
                setPreviewState('revealed');
                setPreviewReplayKey((k) => k + 1);
              }}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col items-center gap-2 ${
                isActive
                  ? 'bg-[#141519] text-white border-[#141519] shadow-md'
                  : 'bg-white text-[#141519] border-zinc-200/90 hover:border-zinc-400'
              }`}
            >
              <div className="relative w-14 h-14 rounded-xl bg-[#090A08] flex items-center justify-center p-1.5 overflow-hidden">
                {char.image_url ? (
                  <img
                    src={char.image_url}
                    alt={char.name}
                    className={`w-full h-full object-contain ${
                      char.enabled && draft.global_enabled ? '' : 'opacity-40 grayscale'
                    }`}
                  />
                ) : null}
              </div>
              <div className="w-full text-center space-y-0.5">
                <p className="text-xs font-extrabold truncate">{char.name}</p>
                <p
                  className={`text-[10px] truncate ${
                    isActive ? 'text-zinc-300' : 'text-zinc-500'
                  }`}
                >
                  {sectionLabel.split('·')[0].trim()}
                </p>
                <span
                  className={`inline-block text-[10px] font-bold ${
                    char.enabled && draft.global_enabled
                      ? isActive
                        ? 'text-[#C5FF3D]'
                        : 'text-emerald-700'
                      : isActive
                      ? 'text-zinc-400'
                      : 'text-zinc-400'
                  }`}
                >
                  {!draft.global_enabled ? 'Muted' : char.enabled ? 'Active' : 'Hidden'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Character Editor + Live Occlusion Preview */}
      {selectedCharacter && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left 7 cols: Simple Configuration Form */}
          <div className="xl:col-span-7 bg-[#F8FAFC] p-4 sm:p-5 rounded-2xl border border-zinc-200/80 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-200/80">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#090A08] p-1 flex items-center justify-center shrink-0">
                  <img
                    src={selectedCharacter.image_url}
                    alt={selectedCharacter.name}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-[#141519]">
                    {selectedCharacter.name}
                  </h4>
                  <p className="text-[11px] text-zinc-500">
                    Configure artwork, hiding edge, animation motion, and device visibility
                  </p>
                </div>
              </div>

              <button
                type="button"
                data-testid="character-individual-toggle"
                onClick={() =>
                  updateCharacter(selectedCharacter.id, {
                    enabled: !selectedCharacter.enabled,
                  })
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                  selectedCharacter.enabled
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-zinc-200/80 text-zinc-600'
                }`}
              >
                {selectedCharacter.enabled ? (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Enabled
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> Disabled
                  </>
                )}
              </button>
            </div>

            {/* Artwork Upload / Replace */}
            <div className="space-y-2">
              <label className="block text-xs font-extrabold text-[#141519]">
                Character Image (Transparent PNG or WebP)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141519] text-white text-xs font-extrabold cursor-pointer hover:bg-zinc-800">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload / Replace Image</span>
                  <input
                    type="file"
                    accept="image/webp,image/png,image/avif,image/svg+xml,image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        onUploadImage(file, (url) => {
                          updateCharacter(selectedCharacter.id, { image_url: url });
                          notify(`${selectedCharacter.name} artwork uploaded (click Save to publish)`);
                        });
                      }
                      e.target.value = '';
                    }}
                  />
                </label>

                {defaultMap.get(selectedCharacter.id)?.image_url &&
                  selectedCharacter.image_url !== defaultMap.get(selectedCharacter.id)?.image_url && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCharacter(selectedCharacter.id, {
                          image_url: defaultMap.get(selectedCharacter.id)!.image_url,
                        })
                      }
                      className="px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-bold text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                    >
                      Restore Default Mascot
                    </button>
                  )}
              </div>
              <input
                type="text"
                value={selectedCharacter.image_url}
                onChange={(e) =>
                  updateCharacter(selectedCharacter.id, { image_url: e.target.value })
                }
                placeholder="/assets/mascots/dslr-camera.webp or https://..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold text-[#141519]"
              />
            </div>

            {/* Name + Page + Section */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-extrabold text-[#141519] mb-1">
                  Character Name
                </label>
                <input
                  type="text"
                  data-testid="character-name-input"
                  value={selectedCharacter.name}
                  onChange={(e) =>
                    updateCharacter(selectedCharacter.id, { name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#141519] mb-1">
                  Associated Page
                </label>
                <select
                  data-testid="character-page-select"
                  value={selectedCharacter.page}
                  onChange={(e) =>
                    updateCharacter(selectedCharacter.id, {
                      page: e.target.value as CharacterPageId,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                >
                  {CHARACTER_PAGE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#141519] mb-1">
                  Associated Section
                </label>
                <select
                  data-testid="character-section-select"
                  value={selectedCharacter.section}
                  onChange={(e) =>
                    updateCharacter(selectedCharacter.id, {
                      section: e.target.value as CharacterSectionId,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                >
                  {CHARACTER_SECTION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Hiding Position + Animation Type + Speed */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-extrabold text-[#141519] mb-1">
                  Hiding Position
                </label>
                <select
                  data-testid="character-position-select"
                  value={selectedCharacter.hiding_position}
                  onChange={(e) => {
                    updateCharacter(selectedCharacter.id, {
                      hiding_position: e.target.value as CharacterHidingPosition,
                    });
                    handleReplayPreview();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                >
                  {CHARACTER_POSITION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#141519] mb-1">
                  Animation Style
                </label>
                <select
                  data-testid="character-animation-select"
                  value={selectedCharacter.animation_type}
                  onChange={(e) => {
                    updateCharacter(selectedCharacter.id, {
                      animation_type: e.target.value as CharacterAnimationType,
                    });
                    handleReplayPreview();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                >
                  {CHARACTER_ANIMATION_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#141519] mb-1">
                  Animation Speed
                </label>
                <select
                  data-testid="character-speed-select"
                  value={selectedCharacter.speed}
                  onChange={(e) => {
                    updateCharacter(selectedCharacter.id, {
                      speed: e.target.value as CharacterAnimationSpeed,
                    });
                    handleReplayPreview();
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold"
                >
                  {CHARACTER_SPEED_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Size + Reveal Distance + Tilt Rotation Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-extrabold text-[#141519]">Character Size</label>
                  <span className="text-xs font-bold tabular-nums text-zinc-600">
                    {selectedCharacter.size}px
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="character-size-range"
                  min={64}
                  max={172}
                  step={2}
                  value={selectedCharacter.size}
                  onChange={(e) =>
                    updateCharacter(selectedCharacter.id, {
                      size: Number(e.target.value),
                      mobile_size: Math.min(92, Math.max(48, Math.round(Number(e.target.value) * 0.64))),
                    })
                  }
                  className="w-full accent-[#141519] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-extrabold text-[#141519]">Peek Distance</label>
                  <span className="text-xs font-bold tabular-nums text-zinc-600">
                    {selectedCharacter.reveal_distance}%
                  </span>
                </div>
                <input
                  type="range"
                  min={35}
                  max={82}
                  step={2}
                  value={selectedCharacter.reveal_distance}
                  onChange={(e) =>
                    updateCharacter(selectedCharacter.id, {
                      reveal_distance: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#141519] cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-extrabold text-[#141519]">Tilt Angle</label>
                  <span className="text-xs font-bold tabular-nums text-zinc-600">
                    {selectedCharacter.rotation}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-20}
                  max={20}
                  step={1}
                  value={selectedCharacter.rotation}
                  onChange={(e) =>
                    updateCharacter(selectedCharacter.id, {
                      rotation: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#141519] cursor-pointer"
                />
              </div>
            </div>

            {/* Device Visibility Toggles */}
            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-zinc-200/80">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#141519] cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedCharacter.desktop_visible}
                  onChange={(e) =>
                    updateCharacter(selectedCharacter.id, { desktop_visible: e.target.checked })
                  }
                  className="rounded accent-[#141519] w-4 h-4 cursor-pointer"
                />
                <Monitor className="w-3.5 h-3.5 text-zinc-500" />
                <span>Show on Desktop & Tablet</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#141519] cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="character-mobile-toggle"
                  checked={selectedCharacter.mobile_visible}
                  onChange={(e) =>
                    updateCharacter(selectedCharacter.id, { mobile_visible: e.target.checked })
                  }
                  className="rounded accent-[#141519] w-4 h-4 cursor-pointer"
                />
                <Smartphone className="w-3.5 h-3.5 text-zinc-500" />
                <span>Show on Mobile Devices</span>
              </label>
            </div>
          </div>

          {/* Right 5 cols: Live Interactive Hide-and-Reveal Preview Stage */}
          <div className="xl:col-span-5 rounded-2xl bg-[#090A08] border border-zinc-800 p-4 sm:p-5 text-white space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-[#C5FF3D]">Live Occlusion Preview</p>
                <p className="text-[11px] text-zinc-400">
                  Preview how {selectedCharacter.name} peeks behind the card before publishing
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  aria-label="Desktop preview"
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    previewDevice === 'desktop'
                      ? 'bg-[#C5FF3D] text-[#090A08]'
                      : 'bg-white/10 text-zinc-300'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  aria-label="Mobile preview"
                  className={`p-1.5 rounded-lg cursor-pointer ${
                    previewDevice === 'mobile'
                      ? 'bg-[#C5FF3D] text-[#090A08]'
                      : 'bg-white/10 text-zinc-300'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Preview Stage Canvas */}
            <div
              data-testid="character-preview-stage"
              className="relative min-h-[320px] rounded-xl bg-[#0D100C] border border-white/10 flex items-center justify-center pt-24 pb-10 px-12 overflow-hidden"
            >
              <div
                className={`relative isolate ${
                  previewDevice === 'mobile' ? 'w-52' : 'w-64'
                }`}
              >
                {draft.global_enabled && selectedCharacter.enabled && (
                  <PeekCharacter
                    character={selectedCharacter}
                    forceState={previewState}
                    forceMobile={previewDevice === 'mobile'}
                    replayKey={previewReplayKey}
                  />
                )}

                {/* Opaque Foreground Studio Card */}
                <div className="relative z-10 rounded-2xl bg-[#151813] border border-white/15 p-4 shadow-2xl space-y-2.5">
                  <div className="h-24 rounded-xl bg-gradient-to-br from-[#20241D] via-[#171B15] to-[#0E100D] border border-white/8 flex items-end p-3">
                    <span className="text-[11px] font-semibold text-[#C5FF3D]">
                      {CHARACTER_SECTION_OPTIONS.find((s) => s.id === selectedCharacter.section)
                        ?.label || 'Studio Section'}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2.5 w-3/4 rounded bg-white/15" />
                    <div className="h-2 w-1/2 rounded bg-white/10" />
                  </div>
                </div>
              </div>
            </div>

            {/* Preview Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="preview-replay-btn"
                  onClick={handleReplayPreview}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#C5FF3D] text-[#090A08] text-xs font-extrabold cursor-pointer hover:brightness-95"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Replay Reveal</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewState((prev) => (prev === 'revealed' ? 'hidden' : 'revealed'))
                  }
                  className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/15 text-white text-xs font-bold cursor-pointer"
                >
                  {previewState === 'revealed' ? 'Tuck Behind Card' : 'Peek Out'}
                </button>
              </div>
              <span className="text-[11px] text-zinc-400">
                {!draft.global_enabled
                  ? 'Global animations off'
                  : !selectedCharacter.enabled
                  ? 'Character disabled'
                  : previewDevice === 'mobile' && !selectedCharacter.mobile_visible
                  ? 'Hidden on mobile'
                  : previewState === 'revealed'
                  ? 'State: Peeking out'
                  : 'State: Hidden behind card'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
