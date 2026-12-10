/**
 * Hub View — "Network" screen
 * Now displays a Pixi.js animation with walking characters. The main room has a button that
 * opens the clothesline in place of the hub.
 */

import React, { useCallback, useState } from 'react';
import { useAuth } from '@/core/auth';
import { useAppState } from '@/core/state-machine';
import { AppState } from '@/core/state-machine/appStateMachine';
import { PixiHub, type CharacterClickData } from './components/PixiHub';
import { ProfileCardView } from '@/features/discovery/components/ProfileCardView';
import { CameraPreview, PinnedRegistrationQR } from '@/features/kiosk';
import { hubService } from './services/hubService';
import { storageService } from '@/core/supabase/storage';
import type { RandomImageData } from '@/features/discovery/types/image';
import { CLOTHESLINE_ROOM, MAIN_ROOM, type RoomId } from './rooms/rooms';
import { ClotheslineView } from '@/features/clothesline';

export const HubView: React.FC = () => {
  const { transitionTo } = useAppState();
  const { kioskOrgId } = useAuth();
  const [selectedProfile, setSelectedProfile] = useState<RandomImageData | null>(null);
  // Lives here, not in PixiHub, so returning from a profile lands back in the same room.
  const [roomId, setRoomId] = useState<RoomId>(MAIN_ROOM);
  const [showClothesline, setShowClothesline] = useState(false);

  const handleCharacterClick = useCallback(
    async (data: CharacterClickData) => {
      try {
        // Fetch the owner's user profile
        const users = await hubService.getAllOrgUsers(kioskOrgId || '');
        const owner = users.find(u => u.user.id === data.owner_id);

        if (!owner) {
          console.error('[HubView] Owner not found:', data.owner_id);
          return;
        }

        // Fetch gesture_image (full photo) for profile display
        const gestureImagePath = await hubService.getGestureImageByOwnerId(
          data.owner_id,
          kioskOrgId || ''
        );

        // Generate signed URL for the gesture image
        let profileImageUrl = '';
        if (gestureImagePath) {
          profileImageUrl = await storageService.getPhotoUrl(gestureImagePath);
        }

        // Build RandomImageData for ProfileCardView using gesture_image
        const profileData: RandomImageData = {
          image: {
            id: data.cropped_image_id,
            owner_id: data.owner_id,
            org_id: kioskOrgId || '',
            storage_path: gestureImagePath || data.storage_path,
            category: 'profile',
            is_public: true,
            created_at: owner.user.created_at,
          },
          owner: {
            ...owner.user,
            org_id: kioskOrgId || '',
          },
          imageUrl: profileImageUrl,
        };

        setSelectedProfile(profileData);
      } catch (error) {
        console.error('[HubView] Failed to load profile:', error);
      }
    },
    [kioskOrgId]
  );

  const handleBack = () => setSelectedProfile(null);
  const handleHome = () => transitionTo(AppState.IDLE);

  if (showClothesline) {
    return <ClotheslineView onExit={() => setShowClothesline(false)} />;
  }

  // Show profile detail if one is selected
  if (selectedProfile) {
    return (
      <ProfileCardView
        profileData={selectedProfile}
        onBack={handleBack}
        backLabel="back to network"
        onHome={handleHome}
      />
    );
  }

  return (
    <>
      <PixiHub
        onCharacterClick={handleCharacterClick}
        orgId={kioskOrgId || ''}
        roomId={roomId}
        onRoomChange={setRoomId}
      />
      {roomId === CLOTHESLINE_ROOM && (
        // Sits under the hub's decorative rope of garments (top-right, see hangHubLine).
        <button
          type="button"
          onClick={() => setShowClothesline(true)}
          className="fixed top-[23%] right-[4%] z-[90] flex cursor-pointer flex-col items-center gap-1 rounded-glass border-0 bg-action-clothesline px-10 py-4 font-jersey text-white lowercase shadow-glass-card transition-transform hover:scale-105"
        >
          <span className="text-display-md leading-none tracking-brand">clothesline</span>
          <span className="font-averia text-body-lg leading-none tracking-[1px]">hang up your outfit!</span>
        </button>
      )}
      {/* TEMPORARY: the top-right QR overlaps the clothesline rope and button,
          so it is hidden in that room. Show it everywhere again once the
          clothesline has its own spot. */}
      {roomId !== CLOTHESLINE_ROOM && <PinnedRegistrationQR />}
      <CameraPreview />
    </>
  );
};