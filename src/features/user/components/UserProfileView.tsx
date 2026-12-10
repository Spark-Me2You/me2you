import React, { useState, useEffect, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/core/auth";
import { profileService } from "@/features/profile-editor/services/profileService";
import type {
  ProfileWithImage,
  UpdateProfileInput,
  GestureCategory,
} from "@/features/profile-editor/types/profileTypes";
import { accessoryService } from "@/features/profile-editor/services/accessoryService";
import { profileCache } from "@/features/profile-editor/services/profileCache";
import { LoadingText } from "@/shared/components/LoadingText";
import type { AccessorySettings } from "@/features/profile-editor/types/profileTypes";
import { DEFAULT_ACCESSORY_SETTINGS } from "@/features/profile-editor/types/profileTypes";
import logo from "@/assets/me2you.png";
import labelBanner1 from "@/assets/label_banner1.svg";
import labelBanner2 from "@/assets/label_banner2b.svg";
import labelBanner3 from "@/assets/label_banner3.svg";
import { UserProfileEditForm, type ProfileDraft } from "./UserProfileEditForm";
import { UserPhotoCaptureModal } from "./UserPhotoCaptureModal";
import { UserMiiPixiPreview } from "./UserMiiPixiPreview";
import { clotheslineStore } from "@/features/clothesline/services/clotheslineStore";
import type { WornGarment } from "@/features/clothesline/types";
import { ClaimScanner } from "@/features/claim";

const TAB =
  "flex-1 cursor-pointer border-0 border-r-2 border-solid border-orange px-1 py-2 font-jersey text-[16px] tracking-[1px] lowercase [transition:background_0.2s,color_0.2s] last:border-r-0";
const TAB_ACTIVE = "bg-orange text-white";
const TAB_IDLE = "bg-orange/8 text-orange hover:bg-orange/15";
const BTN =
  "cursor-pointer rounded-[14px] font-jersey tracking-[1px] lowercase [transition:background_0.2s,transform_0.1s] active:[transform:scale(0.98)]";
// Hierarchy: two primary actions (edit profile, games), two secondary
// actions (messages, scan), then quiet text links for account stuff.
const PRIMARY_BTN = `${BTN} w-full border-0 bg-orange px-[14px] py-5 text-[26px] tracking-[2px] text-white shadow-[0_4px_0_var(--color-orange-dark)] hover:bg-orange-dark`;
const SECONDARY_BTN = `${BTN} border-2 border-solid border-orange bg-white/75 px-[10px] py-4 text-[19px] text-orange hover:bg-white`;
const TEXT_LINK =
  "cursor-pointer border-0 bg-transparent p-2 font-jersey text-[17px] tracking-[1px] text-ink-muted lowercase underline-offset-4 hover:underline";
const FIELD_WRAPPER =
  "relative py-[6px] before:absolute before:top-[10px] before:left-[-6px] before:z-[2] before:h-[10px] before:w-[40px] before:rotate-[-25deg] before:rounded-[2px] before:bg-[rgba(220,210,60,0.8)] after:absolute after:right-[-6px] after:bottom-[10px] after:z-[2] after:h-[10px] after:w-[40px] after:rotate-[-18deg] after:rounded-[2px] after:bg-[rgba(220,210,60,0.8)]";

export const UserProfileView: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signOut, setUserProfile, session } = useAuth();
  const currentUserId = session?.user.id ?? null;

  // Start from the cached copy (e.g. coming back from customize) so the page
  // shows at once; the mount effect still refreshes it in the background.
  const [profileData, setProfileData] = useState<ProfileWithImage | null>(
    () => profileCache.getProfile(currentUserId),
  );
  const [accessorySettings, setAccessorySettings] = useState<AccessorySettings>(
    () => profileCache.getAccessorySettings(currentUserId) ?? DEFAULT_ACCESSORY_SETTINGS,
  );
  // The clothesline garment the mii wears, drawn on the "my mii" tab.
  const [wornGarment, setWornGarment] = useState<WornGarment | null>(
    () => profileCache.getWornGarment(currentUserId) ?? null,
  );
  const [isLoading, setIsLoading] = useState(() => profileCache.getProfile(currentUserId) === null);
  // Edit mode lives in history state too, so coming back from "customize
  // avatar" (opened from the edit screen) lands on the edit screen again.
  const [mode, setMode] = useState<"view" | "edit">(
    () => ((location.state as { mode?: string } | null)?.mode === "edit" ? "edit" : "view"),
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"picture" | "mii">("picture");
  const [profileLoadError, setProfileLoadError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const profileLoadRequestIdRef = useRef(0);
  const accessoryLoadRequestIdRef = useRef(0);
  const saveRequestIdRef = useRef(0);
  const profileLoadTimeoutRef = useRef<number | null>(null);

  const clearProfileLoadTimeout = useCallback(() => {
    if (profileLoadTimeoutRef.current !== null) {
      window.clearTimeout(profileLoadTimeoutRef.current);
      profileLoadTimeoutRef.current = null;
    }
  }, []);

  const loadCoreProfile = useCallback(
    async (options?: { setLoading?: boolean }) => {
      const setLoading = options?.setLoading ?? true;
      const requestId = ++profileLoadRequestIdRef.current;

      if (setLoading) {
        setIsLoading(true);
        setProfileLoadError(null);
        clearProfileLoadTimeout();
        profileLoadTimeoutRef.current = window.setTimeout(() => {
          if (
            mountedRef.current &&
            requestId === profileLoadRequestIdRef.current
          ) {
            console.warn("[UserProfileView] Profile load timed out");
            setIsLoading(false);
            setProfileLoadError("profile is taking too long to load. try again.");
          }
        }, 12000);
      }

      try {
        const data = await profileService.getCurrentProfile({ userId: currentUserId });

        if (!mountedRef.current || requestId !== profileLoadRequestIdRef.current) {
          return;
        }

        setProfileData(data);
      } catch (err) {
        if (!mountedRef.current || requestId !== profileLoadRequestIdRef.current) {
          return;
        }

        console.error("[UserProfileView] Failed to load profile:", err);
      } finally {
        clearProfileLoadTimeout();
        if (
          setLoading &&
          mountedRef.current &&
          requestId === profileLoadRequestIdRef.current
        ) {
          setIsLoading(false);
        }
      }
    },
    [clearProfileLoadTimeout, currentUserId],
  );

  const loadAccessorySettings = useCallback(async () => {
    if (!currentUserId) {
      setAccessorySettings(DEFAULT_ACCESSORY_SETTINGS);
      return;
    }

    const requestId = ++accessoryLoadRequestIdRef.current;

    try {
      const settings = await accessoryService.getAccessorySettings(currentUserId);

      if (!mountedRef.current || requestId !== accessoryLoadRequestIdRef.current) {
        return;
      }

      setAccessorySettings(settings);
    } catch (err) {
      if (!mountedRef.current || requestId !== accessoryLoadRequestIdRef.current) {
        return;
      }

      console.warn("[UserProfileView] Failed to load accessory settings:", err);
      setAccessorySettings(DEFAULT_ACCESSORY_SETTINGS);
    }
  }, [currentUserId]);

  // Reads fail soft (empty result), so a missing garment never breaks the page.
  const loadWornGarment = useCallback(async () => {
    if (!currentUserId) {
      setWornGarment(null);
      return;
    }
    const equipped = await clotheslineStore.getEquipped([currentUserId]);
    if (!mountedRef.current) return;
    const garment = equipped[currentUserId] ?? null;
    setWornGarment(garment);
    profileCache.setWornGarment(currentUserId, garment);
  }, [currentUserId]);

  useEffect(() => {
    mountedRef.current = true;
    // With a cached profile already on screen, refresh quietly.
    void loadCoreProfile({ setLoading: profileCache.getProfile(currentUserId) === null });
    void loadAccessorySettings();
    void loadWornGarment();

    return () => {
      mountedRef.current = false;
      clearProfileLoadTimeout();
    };
  }, [clearProfileLoadTimeout, loadCoreProfile, loadAccessorySettings, loadWornGarment, currentUserId]);

  // Keep the cache in step with what this page shows (fetches and saves).
  useEffect(() => {
    if (currentUserId && profileData) profileCache.setProfile(currentUserId, profileData);
  }, [currentUserId, profileData]);

  useEffect(() => {
    if (currentUserId) profileCache.setAccessorySettings(currentUserId, accessorySettings);
  }, [currentUserId, accessorySettings]);

  const nextSaveToken = useCallback(() => {
    return ++saveRequestIdRef.current;
  }, []);

  const openEdit = () => {
    setMode("edit");
    navigate(location.pathname, { replace: true, state: { mode: "edit" } });
  };

  // The edit form unmounts on the way to "customize avatar", so its unsaved
  // values ride along in this page's history entry.
  const openCustomize = (draft: ProfileDraft) => {
    navigate(location.pathname, { replace: true, state: { mode: "edit", draft } });
    navigate("/user/customize");
  };

  const closeEdit = () => {
    setMode("view");
    navigate(location.pathname, { replace: true, state: null });
  };

  const handleSaveProfile = async (data: UpdateProfileInput) => {
    if (!profileData) return;

    const requestNum = nextSaveToken();

    setIsSaving(true);
    setSaveError(null);

    try {
      const updated = await profileService.updateProfile(
        profileData.profile.id,
        data,
        {
          sessionExpiresAt: session?.expires_at ?? null,
        },
      );

      if (!mountedRef.current || requestNum !== saveRequestIdRef.current) {
        return;
      }

      setUserProfile(updated);
      setProfileData((previous) => {
        if (!previous) {
          return previous;
        }

        return {
          ...previous,
          profile: updated,
        };
      });
      closeEdit();
    } catch (e) {
      if (!mountedRef.current || requestNum !== saveRequestIdRef.current) {
        return;
      }

      const message = e instanceof Error ? e.message : "failed to save profile";
      setSaveError(message);
    } finally {
      if (mountedRef.current && requestNum === saveRequestIdRef.current) {
        setIsSaving(false);
      }
    }
  };

  const handlePhotoCapture = async (photo: Blob, category: GestureCategory) => {
    if (!profileData?.profile.org_id) return;

    const requestNum = nextSaveToken();

    setIsSaving(true);
    setSaveError(null);

    try {
      const result = await profileService.updatePhoto(
        photo,
        profileData.profile.id,
        profileData.profile.org_id,
        category,
        profileData.imageId,
        profileData.imageStoragePath,
        {
          sessionExpiresAt: session?.expires_at ?? null,
        },
      );

      // Before the mounted check: the cached photo is stale even if we've left.
      profileCache.clearProfile();

      if (!mountedRef.current || requestNum !== saveRequestIdRef.current) {
        return;
      }

      if (result.bobbleheadError) {
        setSaveError(
          `photo saved, but bobblehead generation failed: ${result.bobbleheadError}`,
        );
      }
      // Stay in the saving state until the new photo is loaded, so nothing
      // can be opened against the old one. (Errors are logged inside.)
      await loadCoreProfile({ setLoading: false });
      setIsPhotoModalOpen(false);
    } catch (e) {
      if (!mountedRef.current || requestNum !== saveRequestIdRef.current) {
        return;
      }

      const message = e instanceof Error ? e.message : "failed to update photo";
      setSaveError(message);
    } finally {
      if (mountedRef.current && requestNum === saveRequestIdRef.current) {
        setIsSaving(false);
      }
    }
  };

  const handleSignOut = async () => {
    try {
      profileCache.clear();
      await signOut();
      navigate("/user");
    } catch (error) {
      console.error("[UserProfileView] Sign out failed:", error);
    }
  };

  const handleDeleteAccount = async () => {
    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      setDeleteError(null);
      return;
    }
    try {
      setIsDeleting(true);
      await profileService.deleteAccount();
      profileCache.clear();
      await signOut();
      navigate("/user");
    } catch (e) {
      setDeleteError(
        e instanceof Error ? e.message : "failed to delete account",
      );
      setIsConfirmingDelete(false);
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-page-gradient">
        <img src={logo} alt="me2you" className="pointer-events-none absolute top-[7px] left-1/2 z-[100] w-[270px] origin-top -translate-x-1/2 rotate-[3.41deg] select-none" />
        <div className="flex flex-1 items-center justify-center pt-[120px] pb-[60px]">
          <LoadingText className="text-[32px]" />
        </div>
      </div>
    );
  }

  if (!profileData) {
    if (profileLoadError) {
      return (
        <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-page-gradient">
          <img src={logo} alt="me2you" className="pointer-events-none absolute top-[7px] left-1/2 z-[100] w-[270px] origin-top -translate-x-1/2 rotate-[3.41deg] select-none" />
          <div className="flex min-h-0 flex-1 flex-col items-center overflow-x-hidden overflow-y-auto px-[30px] pt-[120px] pb-[60px] [-webkit-overflow-scrolling:touch] before:min-h-0 before:flex-[1_0_0] after:min-h-0 after:flex-[1_0_0]">
            <div className="w-full max-w-[350px] shrink-0 rounded-[24px] bg-glass px-[30px] py-10 shadow-glass backdrop-brightness-98 backdrop-hue-rotate-10 backdrop-saturate-105">
              <div>
                <span className="font-jersey text-[14px] text-white/90 lowercase">{profileLoadError}</span>
                <button
                  type="button"
                  className={`${BTN} col-span-full border-2 border-solid border-purple bg-purple/8 px-[14px] py-5 text-[20px] text-purple hover:bg-purple/16`}
                  onClick={() => {
                    setProfileLoadError(null);
                    void loadCoreProfile();
                    void loadAccessorySettings();
                  }}
                >
                  retry
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return null;
  }

  if (mode === "edit") {
    return (
      <>
        <UserProfileEditForm
          initialData={profileData}
          initialDraft={(location.state as { draft?: ProfileDraft } | null)?.draft}
          gestureImageUrl={profileData.imageUrl}
          accessorySettings={accessorySettings}
          bobbleheadLandmarks={profileData.bobbleheadLandmarks}
          wornGarment={wornGarment}
          onSave={handleSaveProfile}
          onCancel={() => {
            closeEdit();
            setSaveError(null);
          }}
          onChangePhoto={() => setIsPhotoModalOpen(true)}
          onCustomizeAvatar={openCustomize}
          isSubmitting={isSaving}
          error={saveError}
        />
        <UserPhotoCaptureModal
          isOpen={isPhotoModalOpen}
          onClose={() => {
            setIsPhotoModalOpen(false);
            setSaveError(null);
          }}
          onCapture={handlePhotoCapture}
          isSubmitting={isSaving}
          error={saveError}
        />
      </>
    );
  }

  const { profile } = profileData;

  return (
    <>
      {isScannerOpen && (
        <ClaimScanner onClose={() => setIsScannerOpen(false)} />
      )}
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-page-gradient">
        {/* Hidden SVG filter for fractal texture */}
        <svg width="0" height="0" style={{ position: "absolute" }}>
          <defs>
            <filter
              id="fractalTexture"
              x="0"
              y="0"
              width="100%"
              height="100%"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.25 0.25"
                numOctaves={3}
                seed={805}
              />
              <feDisplacementMap
                in="SourceGraphic"
                scale={8}
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>

        <img src={logo} alt="me2you" className="pointer-events-none absolute top-[7px] left-1/2 z-[100] w-[270px] origin-top -translate-x-1/2 rotate-[3.41deg] select-none" />

        <div className="flex min-h-0 flex-1 flex-col items-center overflow-x-hidden overflow-y-auto px-[30px] pt-[120px] pb-[60px] [-webkit-overflow-scrolling:touch] before:min-h-0 before:flex-[1_0_0] after:min-h-0 after:flex-[1_0_0]">
          <div className="w-full max-w-[350px] shrink-0 rounded-[24px] bg-glass px-[30px] py-10 shadow-glass backdrop-brightness-98 backdrop-hue-rotate-10 backdrop-saturate-105">
            <div className="mx-auto mb-6 flex aspect-square w-full max-w-[260px] flex-col overflow-hidden rounded-[16px] border-[3px] border-solid border-orange bg-white">
              <div className="flex w-full shrink-0 border-b-2 border-solid border-orange">
                <button
                  type="button"
                  className={`${TAB} ${activeTab === "picture" ? TAB_ACTIVE : TAB_IDLE}`}
                  onClick={() => setActiveTab("picture")}
                >
                  my picture
                </button>
                <button
                  type="button"
                  className={`${TAB} ${activeTab === "mii" ? TAB_ACTIVE : TAB_IDLE}`}
                  onClick={() => setActiveTab("mii")}
                >
                  my mii
                </button>
              </div>
              <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[linear-gradient(45deg,#eee_25%,transparent_25%),linear-gradient(-45deg,#eee_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#eee_75%),linear-gradient(-45deg,transparent_75%,#eee_75%)] [background-position:0_0,0_8px,8px_-8px,-8px_0] [background-size:16px_16px]">
                {activeTab === "picture" ? (
                  profileData.imageUrl ? (
                    <img
                      src={profileData.imageUrl}
                      alt={profile.name}
                      className="block h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-linear-135 from-orange to-lime">
                      <span className="font-jersey text-[72px] text-white uppercase">
                        {profile.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )
                ) : (
                  <UserMiiPixiPreview
                    className="relative h-full w-full bg-cream"
                    bobbleheadUrl={profileData.bobbleheadUrl}
                    accessorySettings={accessorySettings}
                    landmarks={profileData.bobbleheadLandmarks}
                    garment={wornGarment}
                  />
                )}
              </div>
            </div>

            <div className="mb-[30px] flex flex-col gap-4">
              <h1 className="m-0 text-center font-jersey text-[42px] tracking-[2px] text-orange lowercase">{profile.name}</h1>

              {profile.pronouns && (
                <div className={FIELD_WRAPPER}>
                  <img
                    src={labelBanner1}
                    alt=""
                    className="pointer-events-none absolute inset-x-0 inset-y-[6px] z-0 h-[calc(100%-12px)] w-full select-none"
                  />
                  <div className="relative z-[1] flex flex-col items-center gap-1 px-4 py-3 text-center">
                    <span className="font-jersey text-[18px] tracking-[1px] text-[#444] lowercase">pronouns:</span>
                    <span className="font-jersey text-[22px] leading-[1.4] text-[#111]">
                      {profile.pronouns}
                    </span>
                  </div>
                </div>
              )}

              {profile.major && (
                <div className={FIELD_WRAPPER}>
                  <img
                    src={labelBanner2}
                    alt=""
                    className="pointer-events-none absolute inset-x-0 inset-y-[6px] z-0 h-[calc(100%-12px)] w-full select-none"
                  />
                  <div className="relative z-[1] flex flex-col items-center gap-1 px-4 py-3 text-center">
                    <span className="font-jersey text-[18px] tracking-[1px] text-[#444] lowercase">major:</span>
                    <span className="font-jersey text-[22px] leading-[1.4] text-[#111]">{profile.major}</span>
                  </div>
                </div>
              )}

              {profile.status && (
                <div className={FIELD_WRAPPER}>
                  <img
                    src={labelBanner3}
                    alt=""
                    className="pointer-events-none absolute inset-x-0 inset-y-[6px] z-0 h-[calc(100%-12px)] w-full select-none"
                  />
                  <div className="relative z-[1] flex flex-col items-center gap-1 px-4 py-3 text-center">
                    <span className="font-jersey text-[18px] tracking-[1px] text-[#444] lowercase">status:</span>
                    <span className="font-jersey text-[22px] leading-[1.4] text-[#111]">{profile.status}</span>
                  </div>
                </div>
              )}

              {profile.interests && profile.interests.length > 0 && (
                <div className={FIELD_WRAPPER}>
                  <img
                    src={labelBanner1}
                    alt=""
                    className="pointer-events-none absolute inset-x-0 inset-y-[6px] z-0 h-[calc(100%-12px)] w-full select-none"
                  />
                  <div className="relative z-[1] flex flex-col items-center gap-1 px-4 py-3 text-center">
                    <span className="font-jersey text-[18px] tracking-[1px] text-[#444] lowercase">interests:</span>
                    <span className="font-jersey text-[22px] leading-[1.4] text-[#111]">
                      {profile.interests.join(", ")}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {saveError && <p className="m-0 mb-3 text-center font-jersey text-[15px] text-[#d32f2f]">{saveError}</p>}

            <button onClick={openEdit} className={`${PRIMARY_BTN} mb-3`}>
              edit profile
            </button>

            <button type="button" className={`${PRIMARY_BTN} mb-4`} onClick={() => navigate("/user/games")}>
              games
            </button>

            <div className="mb-6 grid grid-cols-2 gap-2">
              <button type="button" className={SECONDARY_BTN} onClick={() => navigate("/user/messages")}>
                messages
              </button>
              <button type="button" className={SECONDARY_BTN} onClick={() => setIsScannerOpen(true)}>
                scan a code
              </button>
            </div>

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                className={TEXT_LINK}
                aria-expanded={isSettingsOpen}
                onClick={() => {
                  setIsSettingsOpen((open) => !open);
                  setIsConfirmingDelete(false);
                  setDeleteError(null);
                }}
              >
                settings {isSettingsOpen ? "▴" : "▾"}
              </button>
              <span className="text-[#999]" aria-hidden="true">·</span>
              <button type="button" className={TEXT_LINK} onClick={handleSignOut}>
                sign out
              </button>
            </div>

            {isSettingsOpen && (
              <div className="mt-3 rounded-[14px] border border-solid border-ink/12 bg-white/60 p-3">
                {isConfirmingDelete ? (
                  <>
                    <p className="m-0 mb-2 text-center font-jersey text-[16px] text-[#b71c1c] lowercase">
                      this deletes your profile, photos and drawings for good.
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={handleDeleteAccount}
                        disabled={isDeleting}
                        className={`${BTN} flex-2 border-0 bg-[#b71c1c] p-[10px] text-[18px] text-white hover:enabled:bg-[#8b0000] disabled:cursor-not-allowed disabled:bg-[#c8a0a0]`}
                      >
                        {isDeleting ? "deleting..." : "yes, delete it"}
                      </button>
                      <button
                        onClick={() => {
                          setIsConfirmingDelete(false);
                          setDeleteError(null);
                        }}
                        disabled={isDeleting}
                        className={`${BTN} flex-1 border-2 border-solid border-[#ccc] bg-ink/5 p-[10px] text-[18px] text-ink-muted hover:enabled:bg-ink/10 disabled:cursor-not-allowed disabled:opacity-50`}
                      >
                        cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    onClick={handleDeleteAccount}
                    className="w-full cursor-pointer border-0 bg-transparent p-2 font-jersey text-[17px] tracking-[1px] text-[#b71c1c] lowercase hover:underline"
                  >
                    delete account
                  </button>
                )}
              </div>
            )}

            {deleteError && <p className="m-0 mt-2 text-center font-jersey text-[15px] text-[#b71c1c]">{deleteError}</p>}
          </div>
        </div>
      </div>
    </>
  );
};
