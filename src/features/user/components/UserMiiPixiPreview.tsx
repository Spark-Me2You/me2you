import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Application, Assets, Sprite, Texture } from "pixi.js";
import type { Accessory } from "@/core/auth/AuthContext";
import type {
  AccessorySettings,
  AvatarLandmarkPoints,
} from "@/features/profile-editor/types/profileTypes";
import miiBody from "@/assets/mii_body.png";
import { getGarmentPlacement, loadGarmentImage } from "@/features/clothesline/utils/garmentPlacement";
import type { GarmentFit, GarmentKind } from "@/features/clothesline/types";
import {
  HUB_ACCESSORY_TUNING,
  MII_BODY_SCALE,
  MII_FACE_SCALE,
  MII_HEAD_OFFSET_X,
  MII_HEAD_OFFSET_Y,
  getAccessoryPlacement,
  getBalloonCenterFromHandAnchor,
} from "@/shared/utils";

const ACCESSORY_TEXTURES: Record<Accessory, string> = {
  sunglasses: "/accessories/sunglasses.svg",
  hat: "/accessories/hat.svg",
  balloon: "/accessories/balloon.svg",
};

const REQUIRED_LANDMARKS: Array<keyof AvatarLandmarkPoints> = [
  "centroid_point",
  "left_eye_point",
  "right_eye_point",
  "forehead_top_point",
];

export interface PreviewGarment {
  url: string;
  kind: GarmentKind;
  fit: GarmentFit;
}

export interface UserMiiPixiPreviewProps {
  bobbleheadUrl: string | null;
  accessorySettings: AccessorySettings;
  landmarks: AvatarLandmarkPoints | null;
  /** A clothesline garment (top or bottom) to draw over the body, where the user placed it. */
  garment?: PreviewGarment | null;
  className?: string;
  width?: number;
  height?: number;
}

export const UserMiiPixiPreview: React.FC<UserMiiPixiPreviewProps> = ({
  bobbleheadUrl,
  accessorySettings,
  landmarks,
  garment = null,
  className,
  width = 220,
  height = 220,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const bodyRef = useRef<Sprite | null>(null);
  const faceRef = useRef<Sprite | null>(null);
  const accessoryRef = useRef<Sprite | null>(null);
  const garmentRef = useRef<Sprite | null>(null);
  const applyLayoutRef = useRef<() => void>(() => {});
  const hasLoadedOnce = useRef(false);
  const [isReady, setIsReady] = useState(false);
  const [isSceneLoading, setIsSceneLoading] = useState(true);
  const [renderError, setRenderError] = useState<string | null>(null);

  const selectedAccessory = accessorySettings.selected_accessory;
  const garmentUrl = garment?.url ?? null;
  const garmentKind = garment?.kind ?? "top";
  const garmentX = garment?.fit.relativeX ?? 0;
  const garmentY = garment?.fit.relativeY ?? 0;
  const garmentScale = garment?.fit.scale ?? 1;

  const hasAccessoryLandmarks = useMemo(() => {
    if (!landmarks) return false;
    return REQUIRED_LANDMARKS.every((name) => landmarks[name] !== null);
  }, [landmarks]);

  const shouldRenderAccessory =
    selectedAccessory !== null && hasAccessoryLandmarks && bobbleheadUrl !== null;

  const applyLayout = useCallback(() => {
    const body = bodyRef.current;
    const face = faceRef.current;
    if (!body || !face) return;

    const stageBottomY = height;
    const centerX = width / 2;

    body.anchor.set(0.5, 1);
    body.scale.set(MII_BODY_SCALE);
    body.x = centerX;
    body.y = stageBottomY;

    face.anchor.set(0.5, 0.5);
    face.scale.set(MII_FACE_SCALE);
    face.x = centerX + MII_HEAD_OFFSET_X;
    face.y = stageBottomY + MII_HEAD_OFFSET_Y;

    const worn = garmentRef.current;
    if (worn && worn.texture.width && worn.texture.height) {
      const placement = getGarmentPlacement(
        garmentKind,
        body.width,
        body.height,
        worn.texture.width / worn.texture.height,
        { relativeX: garmentX, relativeY: garmentY, scale: garmentScale },
      );
      worn.anchor.set(0.5, 0);
      worn.width = placement.width;
      worn.height = placement.height;
      worn.x = body.x + placement.offsetX;
      worn.y = body.y - placement.topAboveFeet;
    }

    const accessory = accessoryRef.current;
    if (!accessory || !selectedAccessory || !shouldRenderAccessory) {
      return;
    }

    const accTexture = accessory.texture;
    if (!accTexture.width || !accTexture.height) {
      return;
    }

    const placement = getAccessoryPlacement({
      accessory: selectedAccessory,
      faceWidth: face.width,
      faceHeight: face.height,
      accessoryAspectRatio: accTexture.width / accTexture.height,
      relativeX: accessorySettings.relative_x,
      relativeY: accessorySettings.relative_y,
      scale: accessorySettings.scale,
    });

    accessory.anchor.set(0.5, 0.5);
    accessory.width = placement.width;
    accessory.height = placement.height;

    if (placement.anchor === "balloon-hand") {
      const handX =
        body.x + body.width * HUB_ACCESSORY_TUNING.balloon.handXFactor;
      const handY =
        body.y - body.height * HUB_ACCESSORY_TUNING.balloon.handYFactor;
      const balloonCenter = getBalloonCenterFromHandAnchor({
        handX,
        handY,
        balloonWidth: placement.width,
        balloonHeight: placement.height,
        rotationRadians: placement.baseRotation,
        userDeltaX: placement.offsetX,
        userDeltaY: placement.offsetY,
      });

      accessory.x = balloonCenter.x;
      accessory.y = balloonCenter.y;
      accessory.rotation = placement.baseRotation;
      return;
    }

    accessory.x = face.x + placement.offsetX;
    accessory.y = face.y + placement.offsetY;
    accessory.rotation = placement.baseRotation;
  }, [
    accessorySettings.relative_x,
    accessorySettings.relative_y,
    accessorySettings.scale,
    garmentKind,
    garmentScale,
    garmentX,
    garmentY,
    height,
    selectedAccessory,
    shouldRenderAccessory,
    width,
  ]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const app = new Application();
    let disposed = false;

    const init = async () => {
      await app.init({
        width,
        height,
        antialias: true,
        backgroundAlpha: 0,
        autoDensity: true,
        resolution: window.devicePixelRatio,
      });

      if (disposed) {
        app.destroy({ removeView: true });
        return;
      }

      app.canvas.style.pointerEvents = "none";
      container.replaceChildren();
      container.appendChild(app.canvas);
      appRef.current = app;
      setIsReady(true);
    };

    init().catch((error) => {
      console.error("[UserMiiPixiPreview] Failed to init pixi app:", error);
      setRenderError("preview unavailable");
    });

    return () => {
      disposed = true;
      setIsReady(false);
      hasLoadedOnce.current = false;
      bodyRef.current = null;
      faceRef.current = null;
      accessoryRef.current = null;
      garmentRef.current = null;
      if (appRef.current) {
        appRef.current.destroy({ removeView: true });
        appRef.current = null;
      }
    };
  }, [height, width]);

  useEffect(() => {
    if (!isReady || !appRef.current) return;

    let cancelled = false;

    if (!hasLoadedOnce.current) {
      setIsSceneLoading(true);
    }

    const loadScene = async () => {
      const app = appRef.current;
      if (!app) return;

      try {
        // Load every texture before touching the stage. Adding sprites first
        // and loading the rest after let Pixi draw the body and face at their
        // full image size during the awaits, so picking an accessory made the
        // avatar flash huge and then shrink back.
        const [bodyTexture, faceTexture, accessoryTexture, garmentTexture] = await Promise.all([
          Assets.load(miiBody),
          bobbleheadUrl ? Assets.load(bobbleheadUrl) : Promise.resolve(null),
          selectedAccessory && shouldRenderAccessory
            ? Assets.load(ACCESSORY_TEXTURES[selectedAccessory])
            : Promise.resolve(null),
          // A garment that fails to load shouldn't take the whole preview down.
          garmentUrl
            ? loadGarmentImage(garmentUrl)
                .then((image) => Texture.from(image))
                .catch(() => null)
            : Promise.resolve(null),
        ]);
        if (cancelled || !appRef.current) return;

        // Build, size and swap in the new scene synchronously, so no frame is
        // drawn between adding the sprites and laying them out.
        const bodySprite = new Sprite(bodyTexture);
        const faceSprite = faceTexture ? new Sprite(faceTexture) : null;
        const accessorySprite = accessoryTexture ? new Sprite(accessoryTexture) : null;

        app.stage.removeChildren();
        app.stage.addChild(bodySprite);
        const garmentSprite = garmentTexture ? new Sprite(garmentTexture) : null;
        // Over the body, under the face.
        if (garmentSprite) app.stage.addChild(garmentSprite);
        garmentRef.current = garmentSprite;
        if (faceSprite) app.stage.addChild(faceSprite);
        if (accessorySprite) app.stage.addChild(accessorySprite);
        bodyRef.current = bodySprite;
        faceRef.current = faceSprite;
        accessoryRef.current = accessorySprite;

        applyLayoutRef.current();
        setRenderError(null);
        hasLoadedOnce.current = true;
        setIsSceneLoading(false);
      } catch (error) {
        console.error("[UserMiiPixiPreview] Failed to render scene:", error);
        setRenderError("preview unavailable");
        setIsSceneLoading(false);
      }
    };

    void loadScene();

    return () => {
      cancelled = true;
    };
  }, [
    bobbleheadUrl,
    isReady,
    selectedAccessory,
    shouldRenderAccessory,
    garmentUrl,
  ]);

  useEffect(() => {
    applyLayoutRef.current = applyLayout;
  });

  useEffect(() => {
    applyLayout();
  }, [applyLayout]);

  return (
    <div className={`relative flex h-full w-full items-center justify-center ${className ?? ""}`}>
      <div className="relative aspect-square w-[min(100%,220px)] flex-none">
        <div
          ref={containerRef}
          className="h-full w-full [&_canvas]:block [&_canvas]:!h-full [&_canvas]:!w-full"
          style={isSceneLoading ? { visibility: "hidden" } : undefined}
        />
        {isSceneLoading && (
          <div className="absolute inset-0 flex items-center justify-center font-jersey text-[16px] text-[#999]">loading</div>
        )}
      </div>

      {!bobbleheadUrl && !isSceneLoading && (
        <div className="absolute top-[12%] left-1/2 -translate-x-1/2 text-center font-jersey text-[14px] text-[#999]">no face yet</div>
      )}

      {selectedAccessory && !hasAccessoryLandmarks && bobbleheadUrl && !isSceneLoading && (
        <div className="absolute bottom-[10px] left-1/2 w-[calc(100%-20px)] -translate-x-1/2 rounded-[8px] bg-[rgba(255,255,255,0.82)] px-[6px] py-1 text-center font-jersey text-[12px] leading-[1.15] text-[#666]">
          accessory preview appears after landmarks are generated
        </div>
      )}

      {renderError && <div className="absolute bottom-[10px] left-1/2 w-[calc(100%-20px)] -translate-x-1/2 rounded-[8px] bg-[rgba(255,255,255,0.82)] px-[6px] py-1 text-center font-jersey text-[12px] leading-[1.15] text-[#666]">{renderError}</div>}
    </div>
  );
};
