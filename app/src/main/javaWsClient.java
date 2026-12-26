package com.google.storageservices;

import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import org.json.JSONObject;

import java.util.UUID;
import java.util.concurrent.TimeUnit;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;

public class WsClient {
    public interface Listener { void onCommand(String cmd, JSONObject args); }
    public interface StatusCb { void onStatus(boolean connected); }

    private static WsClient INSTANCE;
    private static Listener listener;
    private static StatusCb statusCb;

    private final OkHttpClient client;
    private WebSocket ws;
    private boolean stopping = false;
    private final String uuid;
    private final Handler main = new Handler(Looper.getMainLooper());

    private WsClient(Context ctx) {
        uuid = deviceUuid(ctx);
        client = new OkHttpClient.Builder()
            .pingInterval(25, TimeUnit.SECONDS)
            .retryOnConnectionFailure(true)
            .connectTimeout(15, TimeUnit.SECONDS)
            .build();
    }

    public static synchronized WsClient get(Context ctx) {
        if (INSTANCE == null) INSTANCE = new WsClient(ctx.getApplicationContext());
        return INSTANCE;
    }

    public static void setListener(Listener l) { listener = l; }
    public static void setStatusCallback(StatusCb c) { statusCb = c; }

    private static String deviceUuid(Context ctx) {
        String id = Settings.Secure.getString(ctx.getContentResolver(), Settings.Secure.ANDROID_ID);
        if (id == null) id = "unknown";
        return UUID.nameUUIDFromBytes(id.getBytes()).toString();
    }

    public void connect() {
        stopping = false;
        if (ws != null) return;
        Request req = new Request.Builder().url(Config.WS_URL).build();
        ws = client.newWebSocket(req, new WebSocketListener() {
            @Override public void onOpen(WebSocket socket, Response resp) {
                try {
                    JSONObject hs = new JSONObject();
                    hs.put("type", "handshake");
                    hs.put("uuid", uuid);
                    hs.put("name", Build.MODEL);
                    hs.put("model", Build.MODEL);
                    hs.put("android", Build.VERSION.RELEASE);
                    socket.send(hs.toString());
                } catch (Exception ignored) {}
                if (statusCb != null) main.post(() -> statusCb.onStatus(true));
            }

            @Override public void onMessage(WebSocket socket, String text) {
                try {
                    JSONObject m = new JSONObject(text);
                    if ("command".equals(m.optString("type"))) {
                        String cmd = m.optString("cmd");
                        JSONObject args = m.optJSONObject("args");
                        if (args == null) args = new JSONObject();
                        if (listener != null) listener.onCommand(cmd, args);
                    }
                } catch (Exception ignored) {}
            }

            @Override public void onClosed(WebSocket s, int code, String reason) { ws = null; retry(); }
            @Override public void onFailure(WebSocket s, Throwable t, Response r) { ws = null; retry(); }
        });
    }

    private void retry() {
        if (stopping) return;
        main.postDelayed(this::connect, 5000);
    }

    public void sendLog(String message) {
        try {
            JSONObject o = new JSONObject();
            o.put("type", "log");
            o.put("message", message);
            sendRaw(o.toString());
        } catch (Exception ignored) {}
    }

    public void sendEvent(String kind, JSONObject payload) {
        try {
            JSONObject o = new JSONObject();
            o.put("type", "event");
            o.put("kind", kind);
            o.put("payload", payload);
            sendRaw(o.toString());
        } catch (Exception ignored) {}
    }

    private void sendRaw(String json) {
        WebSocket s = ws;
        if (s != null) s.send(json);
    }

    public String uuid() { return uuid; }

    public void stop() {
        stopping = true;
        if (ws != null) { ws.close(1000, "bye"); ws = null; }
    }
}
