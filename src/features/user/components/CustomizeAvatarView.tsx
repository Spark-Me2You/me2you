import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/core/auth";
import type { Accessory } from "@/core/auth/AuthContext";
import { profileService } from "@/features/profile-editor/services/profileService";
import { accessoryService } from "@/features/profile-editor/services/accessoryService";
import { profileCache } from "@/features/profile-editor/services/profileCache";
import { LoadingText } from "@/shared/components/LoadingText";
import type {
  AccessorySettings,
  AvatarLandmarkPoints,
} from "@/features/profile-editor/types/profileTypes";
import { DEFAULT_ACCESSORY_SETTINGS } from "@/features/profile-editor/types/profileTypes";
import logo from "@/assets/me2you.png";
import { MyClothes } from "@/features/clothesline/components/MyClothes";
import { clotheslineStore } from "@/features/clothesline/services/clotheslineStore";
import type { GarmentFit, WornGarment } from "@/features/clothesline/types";
import { UserMiiPixiPreview } from "./UserMiiPixiPreview";

const ACCESSORY_LABELS: { key: Accessory | null; label: string }[] = [
  { key: null, label: "none" },
  { key: "sunglasses", label: "sunglasses" },
  { key: "hat", label: "hat" },
  { key: "balloon", label: "balloon" },
];

// Preview container size in CSS pixels (matches the preview stage's w/h-[220px] classes)
const PREVIEW_SIZE_PX = 220;

const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));

/** What the drag, size slider and reset act on. */
type EditTarget = "prop" | "outfit";

const EDIT_TARGETS: { key: EditTarget; label: string }[] = [
  { key: "prop", label: "prop" },
  { key: "outfit", label: "outfit" },
];

export const CustomizeAvatarView: React.FC = () => {
  const navigate = useNavigate();
  const { user, userProfile } = useAuth();

  // Coming from the profile page, everything needed is usually cached, so
  // the preview shows at once instead of refetching.
  const [cached] = useState(() => ({
    profile: profileCache.getProfile(user?.id),
    settings: profileCache.getAccessorySettings(user?.id),
  }));
  const isFullyCached = cached.profile !== null && cached.settings !== null;
  const [settings, setSettings] = useState<AccessorySettings>(
    () => cached.settings ?? DEFAULT_ACCESSORY_SETTINGS,
  );
  const [bobbleheadUrl, setBobbleheadUrl] = useState<string | null>(
    () => cached.profile?.bobbleheadUrl ?? null,
  );
  const [bobbleheadLandmarks, setBobbleheadLandmarks] =
    useState<AvatarLandmarkPoints | null>(() => cached.profile?.bobbleheadLandmarks ?? null);
  const [isDataLoading, setIsDataLoading] = useState(!isFullyCached);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The clothesline garment the mii is wearing. MyClothes saves putting it on
  // and taking it off; its position and size save with the rest of the page.
  const [worn, setWorn] = useState<WornGarment | null>(null);
  const [target, setTarget] = useState<EditTarget>("prop");

  // Stable, because MyClothes reloads the wardrobe when this changes.
  const handleWornChange = useCallback((garment: WornGarment | null) => {
    setWorn(garment);
    if (garment) setTarget("outfit");
  }, []);

  // Track pointer drag state without causing re-renders mid-drag
  const dragStart = useRef<{
    px: number;
    py: number;
    rx: number;
    ry: number;
    target: EditTarget;
  } | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Cached data is already showing. Skipping the fetch also means a late
    // response can't overwrite an accessory the user has just picked.
    if (!user?.id || isFullyCached) return;
    const userId = user.id;
    Promise.all([
      profileService.getCurrentProfile({ userId }),
      accessoryService.getAccessorySettings(userId),
    ]).then(([profileData, accSettings]) => {
      setBobbleheadUrl(profileData?.bobbleheadUrl ?? null);
      setBobbleheadLandmarks(profileData?.bobbleheadLandmarks ?? null);
      setSettings(accSettings);
      if (profileData) profileCache.setProfile(userId, profileData);
      profileCache.setAccessorySettings(userId, accSettings);
    }).catch((err) =>
      console.warn("[CustomizeAvatarView] Failed to load preview:", err),
    ).finally(() => {
      setIsDataLoading(false);
    });
  }, [user?.id, isFullyCached]);

  // --- Drag handlers ---

  const hasAccessory = settings.selected_accessory !== null;
  // Fall back to whichever of the two is on the mii.
  const editing: EditTarget | null =
    (target === "outfit" && worn) || (!hasAccessory && worn)
      ? "outfit"
      : hasAccessory
        ? "prop"
        : null;

  const updateFit = useCallback((change: Partial<GarmentFit>) => {
    setWorn((prev) => (prev ? { ...prev, fit: { ...prev.fit, ...change } } : prev));
  }, []);

  const onDragStart = useCallback(
    (clientX: number, clientY: number) => {
      if (!editing) return;
      dragStart.current = {
        px: clientX,
        py: clientY,
        rx: editing === "outfit" && worn ? worn.fit.relativeX : settings.relative_x,
        ry: editing === "outfit" && worn ? worn.fit.relativeY : settings.relative_y,
        target: editing,
      };
    },
    [editing, worn, settings.relative_x, settings.relative_y],
  );

  const onDragMove = useCallback((clientX: number, clientY: number) => {
    const start = dragStart.current;
    if (!start) return;
    const deltaX = clientX - start.px;
    const deltaY = clientY - start.py;
    const newRx = clamp(start.rx + (deltaX / PREVIEW_SIZE_PX) * 100, -40, 40);
    const newRy = clamp(start.ry + (deltaY / PREVIEW_SIZE_PX) * 100, -40, 40);
    if (start.target === "outfit") {
      updateFit({ relativeX: newRx, relativeY: newRy });
    } else {
      setSettings((prev) => ({ ...prev, relative_x: newRx, relative_y: newRy }));
    }
  }, [updateFit]);

  const onDragEnd = useCallback(() => {
    dragStart.current = null;
  }, []);

  // Mouse events
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    onDragStart(e.clientX, e.clientY);
  };
  const handleMouseMove = useCallback(
    (e: MouseEvent) => onDragMove(e.clientX, e.clientY),
    [onDragMove],
  );
  const handleMouseUp = useCallback(() => onDragEnd(), [onDragEnd]);

  // Touch events
  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    onDragStart(t.clientX, t.clientY);
  };
  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      e.preventDefault();
      const t = e.touches[0];
      if (t) onDragMove(t.clientX, t.clientY);
    },
    [onDragMove],
  );
  const handleTouchEnd = useCallback(() => onDragEnd(), [onDragEnd]);

  // Attach/detach global drag listeners
  useEffect(() => {
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    el.addEventListener("touchmove", handleTouchMove, { passive: false });
    el.addEventListener("touchend", handleTouchEnd);
    return () => {
      el.removeEventListener("touchmove", handleTouchMove);
      el.removeEventListener("touchend", handleTouchEnd);
    };
  }, [handleTouchMove, handleTouchEnd]);

  // --- Save ---

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleSave = async () => {
    if (!user || !userProfile?.org_id) return;
    setIsSaving(true);
    setError(null);
    try {
      await accessoryService.upsertAccessorySettings(
        user.id,
        userProfile.org_id,
        settings,
      );
      // Wearing it saved already; this saves where it was moved to.
      if (worn) {
        await clotheslineStore.setEquipped(user.id, userProfile.org_id, worn.id, worn.fit);
      }
      // So the profile page shows the new accessory and outfit straight away.
      profileCache.setAccessorySettings(user.id, settings);
      profileCache.setWornGarment(user.id, worn);
      // The phone's back gesture may have left this page mid-save.
      if (!mountedRef.current) return;
      // Back to the edit screen this was opened from (UserProfileView keeps
      // edit mode in history state), or to the profile if opened directly.
      if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
      else navigate("/user/profile", { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "failed to save");
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    if (editing === "outfit") {
      updateFit({ relativeX: 0, relativeY: 0, scale: 1 });
      return;
    }
    setSettings((prev) => ({
      ...prev,
      relative_x: 0,
      relative_y: 0,
      scale: 1,
    }));
  };

  const editedScale = editing === "outfit" && worn ? worn.fit.scale : settings.scale;
  const setEditedScale = (scale: number) => {
    if (editing === "outfit") updateFit({ scale });
    else setSettings((prev) => ({ ...prev, scale }));
  };

  return (
    <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-[linear-gradient(to_bottom,#58e7f7_0%,#fefffb_100%)]">
      <img src={logo} alt="me2you" className="pointer-events-none absolute top-[7px] left-1/2 z-[100] w-[270px] origin-top -translate-x-1/2 rotate-[3.41deg] select-none" />

      <div className="block min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-6 pt-24 pb-8 [-webkit-overflow-scrolling:touch]">
        <div className="mx-auto flex w-full max-w-[350px] flex-col items-center gap-5 rounded-[24px] bg-glass px-[28px] py-8 shadow-glass backdrop-brightness-98 backdrop-hue-rotate-10 backdrop-saturate-105">
          <h2 className="m-0 text-center font-jersey text-[36px] tracking-[2px] text-[#e44805] lowercase">customize avatar</h2>

          {/* Mii preview with accessory overlay + drag + scale slider */}
          <div className="flex items-center gap-3">
            <div
              ref={previewRef}
              className={`h-[220px] w-[220px] shrink-0 overflow-hidden rounded-[16px] border-[3px] border-solid border-[#e44805] bg-[#fefffb] ${editing ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
              onMouseDown={editing ? handleMouseDown : undefined}
              onTouchStart={editing ? handleTouchStart : undefined}
            >
              {isDataLoading ? (
                <div className="flex h-full w-full items-center justify-center"><LoadingText className="text-[20px]" /></div>
              ) : (
                <UserMiiPixiPreview
                  className="relative h-full w-full bg-[#fefffb]"
                  bobbleheadUrl={bobbleheadUrl}
                  accessorySettings={settings}
                  landmarks={bobbleheadLandmarks}
                  garment={worn}
                />
              )}
            </div>

            {/* Vertical scale slider */}
            {editing && (
              <div className="flex h-[220px] flex-col items-center justify-center gap-[6px]">
                <span className="text-center font-jersey text-[13px] leading-none text-[#e44805] select-none">big</span>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={editedScale}
                  onChange={(e) => setEditedScale(parseFloat(e.target.value))}
                  className="h-[140px] w-8 shrink-0 cursor-pointer [direction:rtl] [writing-mode:vertical-lr] accent-[#e44805] [appearance:slider-vertical] [-webkit-appearance:slider-vertical]"
                  aria-label={editing === "outfit" ? "Outfit size" : "Accessory size"}
                />
                <span className="text-center font-jersey text-[13px] leading-none text-[#e44805] select-none">small</span>
              </div>
            )}
          </div>

          {/* Which one the drag and slider move, when the mii has both */}
          {hasAccessory && worn && (
            <div className="mt-[-8px] flex items-center gap-2" role="group" aria-label="what to move">
              <span className="font-jersey text-[15px] text-ink-muted lowercase select-none">move</span>
              {EDIT_TARGETS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={editing === key}
                  onClick={() => setTarget(key)}
                  className={`cursor-pointer rounded-[20px] border-2 border-solid border-orange px-3 py-[6px] font-jersey text-[16px] tracking-[1px] lowercase ${editing === key ? "bg-orange text-white" : "bg-white text-orange"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Drag hint */}
          {editing && (
            <p className="m-0 mt-[-8px] text-center font-jersey text-[14px] text-[#999] select-none">
              drag to move your {editing === "outfit" ? (worn?.kind === "bottom" ? "bottoms" : "top") : "prop"}
            </p>
          )}

          {/* Accessory chip selector */}
          <div className="flex w-full flex-wrap justify-center gap-2">
            {ACCESSORY_LABELS.map(({ key, label }) => (
              <button
                key={label}
                type="button"
                onClick={() =>
                  setSettings((prev) => ({ ...prev, selected_accessory: key }))
                }
                className={`cursor-pointer rounded-[20px] border-2 border-solid border-[#e44805] px-4 py-[10px] font-jersey text-[18px] tracking-[1px] lowercase [transition:background_0.15s,color_0.15s,transform_0.1s] active:[transform:scale(0.96)] ${settings.selected_accessory === key ? "bg-[#e44805] text-white hover:bg-[#c53d04]" : "bg-[rgba(228,72,5,0.08)] text-[#e44805] hover:bg-[rgba(228,72,5,0.16)]"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Reset placement */}
          {editing && (
            <button
              type="button"
              onClick={handleReset}
              className="cursor-pointer rounded-[10px] border border-dashed border-[#e44805] bg-transparent px-[18px] py-2 font-jersey text-[16px] tracking-[1px] text-[#e44805] lowercase transition-[background] duration-150 hover:bg-[rgba(228,72,5,0.07)]"
            >
              reset position
            </button>
          )}

          {user && userProfile?.org_id && (
            <MyClothes userId={user.id} orgId={userProfile.org_id} onWornChange={handleWornChange} />
          )}

          {error && <p className="m-0 text-center font-jersey text-[15px] text-[#d32f2f]">{error}</p>}

          <div className="flex w-full gap-[10px]">
            <button
              type="button"
              onClick={() =>
                // history.state.idx is React Router's position in this tab;
                // 0 means this page was opened directly, so -1 would leave the app.
                (window.history.state?.idx ?? 0) > 0
                  ? navigate(-1)
                  : navigate("/user/profile")
              }
              disabled={isSaving}
              className="flex-1 border-[#ccc] bg-[rgba(0,0,0,0.05)] text-[#666] hover:enabled:bg-[rgba(0,0,0,0.1)] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer rounded-[14px] border-2 border-solid px-[14px] py-[18px] font-jersey text-[22px] tracking-[1px] lowercase [transition:background_0.2s,transform_0.1s] active:enabled:[transform:scale(0.98)]"
            >
              cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="flex-2 border-[#e44805] bg-[#e44805] text-white hover:enabled:bg-[#c53d04] disabled:cursor-not-allowed disabled:border-[#c8a090] disabled:bg-[#c8a090] cursor-pointer rounded-[14px] border-2 border-solid px-[14px] py-[18px] font-jersey text-[22px] tracking-[1px] lowercase [transition:background_0.2s,transform_0.1s] active:enabled:[transform:scale(0.98)]"
            >
              {isSaving ? "saving..." : "save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
