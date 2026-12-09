package cl.tecnicahidraulica.inventario;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String SCAN_ACTION = "android.intent.action.SCANRESULT";
    private static final int MAX_CODE_LENGTH = 512;
    private WebView inventoryView;
    private boolean receiverRegistered;

    private final BroadcastReceiver scanReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (!receiverRegistered || !SCAN_ACTION.equals(intent.getAction())) return;
            String code = intent.getStringExtra("value");
            if (code == null || code.trim().isEmpty()) code = intent.getStringExtra("barcode_string");
            if (code == null || code.length() > MAX_CODE_LENGTH || code.trim().isEmpty()) return;
            sendToInventory("window.dispatchEvent(new CustomEvent('th-inventory-scan', { detail: "
                + JSONObject.quote(code.trim()) + " }));");
        }
    };

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        inventoryView = getBridge().getWebView();
        WebSettings settings = inventoryView.getSettings();
        settings.setDomStorageEnabled(true);
        settings.setTextZoom(100);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        inventoryView.setFocusable(true);
        inventoryView.setFocusableInTouchMode(true);
    }

    @Override
    public void onResume() {
        super.onResume();
        ContextCompat.registerReceiver(this, scanReceiver, new IntentFilter(SCAN_ACTION), ContextCompat.RECEIVER_EXPORTED);
        receiverRegistered = true;
        sendToInventory("window.dispatchEvent(new Event('th-inventory-resume'));");
    }

    @Override
    public void onPause() {
        if (receiverRegistered) {
            receiverRegistered = false;
            unregisterReceiver(scanReceiver);
        }
        super.onPause();
    }

    private void sendToInventory(String operation) {
        if (inventoryView == null) return;
        String origin = JSONObject.quote(getBridge().getServerUrl());
        // An external scanner app can only deliver a read to the configured inventory page.
        inventoryView.post(() -> {
            if (receiverRegistered) inventoryView.evaluateJavascript(
                "if (location.origin === " + origin + " && new URLSearchParams(location.search).get('nativeScanner') === '1') {"
                    + operation + "}", null);
        });
    }
}
