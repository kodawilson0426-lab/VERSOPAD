package com.coldakoda.versopad;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Our native plugin (Kotlin SQLite + C++ analysis) must be
        // registered before the bridge starts.
        registerPlugin(VersoPadNativePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
