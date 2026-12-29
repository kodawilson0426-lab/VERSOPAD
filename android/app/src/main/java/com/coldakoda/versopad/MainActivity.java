package com.coldakoda.versopad;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import androidx.activity.EdgeToEdge;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {

    private static final int REQUEST_RECORD_AUDIO = 0x5650; // "VP"

    /**
     * Mic-permission bookkeeping for a clear denied vs
     * permanently-denied state (read by the plugin's
     * micPermissionState). Android alone cannot distinguish
     * "never asked" from "permanently denied" — both report
     * shouldShowRequestPermissionRationale=false — so we remember
     * that we asked, and whether the last known state was granted
     * (a Settings-side revoke after a grant resets the prompt, so
     * that case reads as "not asked", not "permanently denied").
     * Only booleans are stored; no audio or content.
     */
    static final String MIC_PREFS = "versopad-permissions";
    static final String MIC_PREF_ASKED = "mic_asked";
    static final String MIC_PREF_LAST_GRANTED = "mic_last_granted";

    private SharedPreferences micPrefs() {
        return getSharedPreferences(MIC_PREFS, Context.MODE_PRIVATE);
    }

    private void rememberMicState(boolean asked, boolean granted) {
        micPrefs().edit()
                .putBoolean(MIC_PREF_ASKED, asked)
                .putBoolean(MIC_PREF_LAST_GRANTED, granted)
                .apply();
    }

    /** WebView permission request waiting on the runtime mic prompt. */
    private PermissionRequest pendingMicRequest;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Our native plugin (Kotlin SQLite + C++ analysis) must be
        // registered before the bridge starts.
        registerPlugin(VersoPadNativePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Replace Capacitor's chrome client with a stricter subclass:
        // getUserMedia may capture AUDIO only, only from the app's own
        // local origin, and only after the user grants RECORD_AUDIO.
        // (Capacitor's default would also grant VIDEO_CAPTURE and any
        // unknown resource; VersoPad never needs either.)
        Bridge bridge = getBridge();
        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().setWebChromeClient(new MicWebChromeClient(bridge));
        }
        // Cold-start OAuth redirect (D1): if the system browser launched
        // us from com.coldakoda.versopad://oauth/<provider>, hand the
        // URL to the plugin, which validates it strictly and holds it
        // for the bridge's getLaunchOAuthUrl(). Never logged: it
        // carries the authorization code.
        handleOAuthIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        // Warm-start OAuth redirect: plugin validates and forwards to
        // JS via the "oauthRedirect" Capacitor bridge event.
        handleOAuthIntent(intent);
    }

    private void handleOAuthIntent(Intent intent) {
        if (intent == null || intent.getData() == null) {
            return;
        }
        VersoPadNativePlugin.handleOAuthRedirectUrl(intent.getData().toString());
    }

    @Override
    public void onRequestPermissionsResult(
            int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQUEST_RECORD_AUDIO || pendingMicRequest == null) {
            return;
        }
        PermissionRequest request = pendingMicRequest;
        pendingMicRequest = null;
        // Empty grantResults = the request was interrupted (e.g. the
        // permission dialog was dismissed by the system): deny, and
        // do not record it as a user denial.
        boolean granted = grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED;
        if (grantResults.length > 0) {
            rememberMicState(true, granted);
        }
        if (granted && !isFinishing() && !isDestroyed()) {
            request.grant(new String[] {PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        } else {
            request.deny();
        }
    }

    @Override
    public void onDestroy() {
        if (pendingMicRequest != null) {
            pendingMicRequest.deny();
            pendingMicRequest = null;
        }
        super.onDestroy();
    }

    /**
     * True only for the app's own local WebView origin. Capacitor
     * serves the app from https://localhost (capacitor://localhost
     * on some configurations); file:// and any other host never get
     * the microphone, even if RECORD_AUDIO is already granted.
     */
    private static boolean isLocalAppOrigin(Uri origin) {
        if (origin == null || !"localhost".equals(origin.getHost())) {
            return false;
        }
        String scheme = origin.getScheme();
        return "https".equals(scheme)
                || "http".equals(scheme)
                || "capacitor".equals(scheme);
    }

    private class MicWebChromeClient extends BridgeWebChromeClient {

        MicWebChromeClient(Bridge bridge) {
            super(bridge);
        }

        @Override
        public void onPermissionRequest(final PermissionRequest request) {
            boolean wantsAudio = false;
            for (String resource : request.getResources()) {
                if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)) {
                    wantsAudio = true;
                    break;
                }
            }
            // Audio capture only, from our own origin. Video capture and
            // every other resource are denied outright (never granted as
            // a side effect of a mic request).
            if (!wantsAudio || !isLocalAppOrigin(request.getOrigin())) {
                request.deny();
                return;
            }
            if (ContextCompat.checkSelfPermission(
                            MainActivity.this, Manifest.permission.RECORD_AUDIO)
                    == PackageManager.PERMISSION_GRANTED) {
                rememberMicState(true, true);
                request.grant(
                        new String[] {PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                return;
            }
            if (isFinishing() || isDestroyed()) {
                // Prompting from a dying activity can throw or strand
                // the WebView request unanswered; deny cleanly so JS
                // gets NotAllowedError instead of hanging.
                request.deny();
                return;
            }
            if (pendingMicRequest != null) {
                pendingMicRequest.deny();
            }
            pendingMicRequest = request;
            try {
                ActivityCompat.requestPermissions(
                        MainActivity.this,
                        new String[] {Manifest.permission.RECORD_AUDIO},
                        REQUEST_RECORD_AUDIO);
            } catch (RuntimeException e) {
                pendingMicRequest = null;
                request.deny();
            }
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest request) {
            // The page navigated away or the WebView tore the request
            // down while the system prompt was up. Drop our reference
            // so the eventual permission result is not granted into a
            // dead request, and a later recording attempt starts
            // clean instead of denying a stale pending request.
            if (pendingMicRequest == request) {
                pendingMicRequest = null;
            }
            super.onPermissionRequestCanceled(request);
        }
    }
}
