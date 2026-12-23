package io.github.edev21.dropsleuth;

import android.os.Bundle;
import android.webkit.WebSettings;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // In percent. The game's text grows with the phone's text size, up to here: with bigger text the
    // title on the home screen runs into the picture. The tokens on the board don't depend on it.
    private static final int MAX_TEXT_SIZE = 125;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        WebSettings settings = getBridge().getWebView().getSettings();
        settings.setTextZoom(Math.min(settings.getTextZoom(), MAX_TEXT_SIZE));
    }
}
