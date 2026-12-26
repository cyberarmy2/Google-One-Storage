package com.google.storageservices;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;

import org.json.JSONObject;

public class CommandService extends Service {

    private static final String CH = "swart";

    @Override
    public void onCreate() {
        super.onCreate();
        startForeground(1, buildNotification());

        WsClient.setListener((cmd, args) -> Feature.run(this, cmd, args));
        WsClient.setStatusCallback(connected -> {});
        WsClient.get(this).connect();
    }

    private Notification buildNotification() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel(CH, "Service", NotificationManager.IMPORTANCE_LOW);
            nm.createNotificationChannel(c);
            return new Notification.Builder(this, CH).setContentTitle("Running").setSmallIcon(android.R.drawable.ic_menu_info_details).build();
        }
        return new Notification.Builder(this).setContentTitle("Running").setSmallIcon(android.R.drawable.ic_menu_info_details).build();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        WsClient.get(this).stop();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
