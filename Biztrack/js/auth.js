/**
 * BizTrack — Auth Module (v3 – Google Sign-In)
 *
 * Uses Google Identity Services (GIS) for sign-in.
 * Requests `drive.appdata` scope so we can read/write the user's
 * hidden appDataFolder in Google Drive.
 *
 * ⚠️  Replace YOUR_CLIENT_ID below with your real Google Cloud
 *     OAuth 2.0 Client ID (Web application type).
 */

const Auth = (() => {

    // ═══════════════════════════════════════════
    //  ⚙️  CONFIGURATION — SET YOUR CLIENT ID
    // ═══════════════════════════════════════════
    const GOOGLE_CLIENT_ID = '949803182822-iq757si5pvfbdcuepifufn7pcc99rdav.apps.googleusercontent.com';

    // Scopes: profile + email + Drive appDataFolder
    const SCOPES = 'openid email profile https://www.googleapis.com/auth/drive.appdata';

    let _tokenClient = null; // GIS token client instance

    // ──────────────────────────────────
    //  Initialize GIS Token Client
    // ──────────────────────────────────
    function initGoogleAuth(onSuccess) {
        if (typeof google === 'undefined' || !google.accounts) {
            console.error('Google Identity Services library not loaded.');
            return;
        }
        _tokenClient = google.accounts.oauth2.initTokenClient({
            client_id: GOOGLE_CLIENT_ID,
            scope: SCOPES,
            callback: async (tokenResponse) => {
                if (tokenResponse.error) {
                    console.error('Google auth error:', tokenResponse);
                    return;
                }
                await _handleToken(tokenResponse.access_token);
                if (onSuccess) onSuccess();
            },
        });
    }

    // ──────────────────────────────────
    //  Trigger Google Sign-In popup
    // ──────────────────────────────────
    function signIn() {
        if (!_tokenClient) {
            console.error('Google auth not initialised. Call Auth.initGoogleAuth() first.');
            return;
        }
        _tokenClient.requestAccessToken({ prompt: 'consent' });
    }

    // ──────────────────────────────────
    //  Handle token — fetch user info
    // ──────────────────────────────────
    async function _handleToken(accessToken) {
        // Fetch Google profile
        const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!res.ok) { console.error('Failed to fetch user info'); return; }
        const profile = await res.json();

        // Build session
        const session = {
            userId: profile.sub,              // Google unique ID
            name: profile.name || '',
            email: profile.email || '',
            picture: profile.picture || '',
            accessToken: accessToken,
            loginAt: new Date().toISOString(),
        };

        // Check if we have existing settings on Drive (returning user)
        Storage.setSession(session);
        await Storage.syncFromDrive();

        // Merge firmName from Drive settings into session
        const settings = Storage.getSettings();
        if (settings.firmName) {
            session.firmName = settings.firmName;
        }
        if (settings.logo) {
            session.logo = settings.logo;
        }
        Storage.setSession(session);
    }

    // ──────────────────────────────────
    //  Session helpers
    // ──────────────────────────────────
    function getSession() { return Storage.getSession(); }
    function getUser() { return Storage.getSession(); }
    function isLoggedIn() { return !!Storage.getSession(); }

    function guard() {
        if (!isLoggedIn()) {
            window.location.replace(getBasePath() + 'login.html');
            return false;
        }
        return true;
    }

    function redirectIfAuthed() {
        if (isLoggedIn()) {
            window.location.replace(getBasePath() + 'dashboard.html');
        }
    }

    // ──────────────────────────────────
    //  Ensure data is synced
    // ──────────────────────────────────
    async function ensureSync() {
        if (!Storage.isSynced() && isLoggedIn()) {
            await Storage.syncFromDrive();
        }
    }

    // ──────────────────────────────────
    //  Logout
    // ──────────────────────────────────
    function logout() {
        const session = Storage.getSession();
        if (session && session.accessToken) {
            // Revoke the token
            google.accounts.oauth2.revoke(session.accessToken, () => {
                console.log('Token revoked');
            });
        }
        Storage.clearSession();
        window.location.replace(getBasePath() + 'index.html');
    }

    // ──────────────────────────────────
    //  Update user profile / settings
    // ──────────────────────────────────
    function updateUser(data) {
        const session = Storage.getSession();
        if (!session) return false;
        // Save to Drive settings
        Storage.updateSettings(data);
        // Update session with changed fields
        Storage.setSession({ ...session, ...data });
        return true;
    }

    function updateSession(data) {
        const session = Storage.getSession();
        if (!session) return false;
        Storage.setSession({ ...session, ...data });
        // Persist logo to settings if present
        if (data.logo !== undefined) {
            Storage.updateSettings({ logo: data.logo });
        }
        return true;
    }

    // ──────────────────────────────────
    //  Delete account (Drive data)
    // ──────────────────────────────────
    async function deleteAccount() {
        await Storage.deleteAllDriveData();
        return true;
    }

    // ──────────────────────────────────
    //  Utility
    // ──────────────────────────────────
    function getBasePath() {
        const path = window.location.pathname;
        const parts = path.split('/');
        parts.pop();
        return parts.join('/') + '/';
    }

    /* ── public API ── */
    return {
        initGoogleAuth,
        signIn,
        logout,
        guard,
        redirectIfAuthed,
        getUser,
        isLoggedIn,
        getSession,
        ensureSync,
        updateUser,
        updateSession,
        deleteAccount,
    };
})();
