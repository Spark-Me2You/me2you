import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ErrorBoundary, PageCrashFallback } from "@/core/monitoring";
import {
  ProtectedRoute,
  AdminOnlyRoute,
  UserProtectedRoute,
} from "@/core/auth";
import { AdminLoginPage, OrgSelectorPage } from "@/features/admin";
import { RegistrationPage } from "@/features/registration";
import {
  UserLandingPage,
  UserProfileView,
  UserGalleryPage,
  UserGameScoresPage,
  UserGamesPage,
  UserCandyPage,
  UserBountiesPage,
  BountyCatchPage,
  CustomizeAvatarView,
} from "@/features/user";
import { ClaimPage, ClaimSuccessPage, ClaimErrorPage } from "@/features/claim";
import { MessagesView } from "@/features/messages";
import AppContainer from "./AppContainer";

/**
 * Main App Component
 * Configures routing for user sign-in, admin login, registration, and kiosk mode
 * - /: Redirects to /user (main entry point)
 * - /user: Public mobile user sign-in landing page
 * - /user/profile: Protected user profile view
 * - /register: Public mobile user registration page (via QR code)
 * - /login: Public admin login page
 * - /select-org: Admin-only organization selector (leads to kiosk mode)
 * - /app: Protected route wrapping the state machine (admin or kiosk only)
 */
function App() {
  const { pathname } = useLocation();

  // Keyed by path so navigating away (including the phone's back button)
  // clears a crash instead of staying on the fallback.
  return (
    <ErrorBoundary key={pathname} fallback={<PageCrashFallback />}>
      <Routes>
        {/* Public route: Admin login */}
        <Route path="/login" element={<AdminLoginPage />} />

        {/* Public route: Mobile user sign-in */}
        <Route path="/user" element={<UserLandingPage />} />

        {/* Public route: Mobile user registration */}
        <Route path="/register" element={<RegistrationPage />} />

        {/* User-only route: Mobile user profile */}
        <Route
          path="/user/profile"
          element={
            <UserProtectedRoute>
              <UserProfileView />
            </UserProtectedRoute>
          }
        />

        {/* User-only route: Personal drawings gallery */}
        <Route
          path="/user/gallery"
          element={
            <UserProtectedRoute>
              <UserGalleryPage />
            </UserProtectedRoute>
          }
        />

        {/* User-only route: Games home (scores, candy, bounties) */}
        <Route
          path="/user/games"
          element={
            <UserProtectedRoute>
              <UserGamesPage />
            </UserProtectedRoute>
          }
        />

        {/* User-only route: Personal game scores */}
        <Route
          path="/user/game-scores"
          element={
            <UserProtectedRoute>
              <UserGameScoresPage />
            </UserProtectedRoute>
          }
        />
        {/* User-only route: Candy vouchers won in Gumball Slice */}
        <Route
          path="/user/candy"
          element={
            <UserProtectedRoute>
              <UserCandyPage />
            </UserProtectedRoute>
          }
        />
        {/* User-only route: Bounty game hunts, catches and log */}
        <Route
          path="/user/bounties"
          element={
            <UserProtectedRoute>
              <UserBountiesPage />
            </UserProtectedRoute>
          }
        />
        {/* User-only route: a bounty's target scanned the hunter's catch code
            (UserProtectedRoute sends signed-out phones to sign in and back) */}
        <Route
          path="/user/bounties/catch/:bountyId"
          element={
            <UserProtectedRoute>
              <BountyCatchPage />
            </UserProtectedRoute>
          }
        />
        {/* User-only route: Avatar accessory customization */}
        <Route
          path="/user/customize"
          element={
            <UserProtectedRoute>
              <CustomizeAvatarView />
            </UserProtectedRoute>
          }
        />

        {/* User-only route: Personal messages inbox */}
        <Route
          path="/user/messages"
          element={
            <UserProtectedRoute>
              <MessagesView />
            </UserProtectedRoute>
          }
        />

        {/* Admin-only route: Organization selector */}
        <Route
          path="/select-org"
          element={
            <AdminOnlyRoute>
              <OrgSelectorPage />
            </AdminOnlyRoute>
          }
        />

        {/* Protected route: Main app with state machine (admin or kiosk) */}
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <AppContainer />
            </ProtectedRoute>
          }
        />

        {/* Public routes: claim flow (ClaimPage handles its own auth redirect) */}
        <Route path="/claim/:tokenId" element={<ClaimPage />} />
        <Route path="/claim/success" element={<ClaimSuccessPage />} />
        <Route path="/claim/error" element={<ClaimErrorPage />} />

        {/* Default redirect to user landing page */}
        <Route path="/" element={<Navigate to="/user" replace />} />

        {/* Catch-all: redirect to user landing page */}
        <Route path="*" element={<Navigate to="/user" replace />} />
      </Routes>
    </ErrorBoundary>
  );
}

export default App;
