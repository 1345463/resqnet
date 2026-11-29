package com.resqnet.field;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattServer;
import android.bluetooth.BluetoothGattServerCallback;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseData;
import android.bluetooth.le.AdvertiseSettings;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.net.wifi.p2p.WifiP2pConfig;
import android.net.wifi.p2p.WifiP2pDevice;
import android.net.wifi.p2p.WifiP2pInfo;
import android.net.wifi.p2p.WifiP2pManager;
import android.os.Build;
import android.os.Looper;
import android.os.ParcelUuid;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.io.PrintWriter;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 手机直连：Wi-Fi Direct 建组 + TCP 广播。
 * 主机 createGroup 后监听 8988；客户端连上组后连 192.168.49.1:8988。
 */
@CapacitorPlugin(name = "PeerLink")
public class PeerLinkPlugin extends Plugin {
    private static final int PORT = 8988;
    private static final int PERMISSION_REQUEST = 4311;
    private static final UUID BLE_SERVICE = UUID.fromString("6e400001-b5a3-f393-e0a9-e50e24dcca9e");
    private static final UUID BLE_RX = UUID.fromString("6e400002-b5a3-f393-e0a9-e50e24dcca9e");
    private static final UUID BLE_TX = UUID.fromString("6e400003-b5a3-f393-e0a9-e50e24dcca9e");
    private static final UUID BLE_CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");

    private WifiP2pManager p2p;
    private WifiP2pManager.Channel channel;
    private BroadcastReceiver receiver;
    private boolean receiverRegistered = false;
    private ServerSocket server;
    private Socket clientSocket;
    private final List<Socket> clients = Collections.synchronizedList(new ArrayList<>());
    private final ExecutorService io = Executors.newCachedThreadPool();
    private PluginCall pendingPermission;
    private String role = "idle";
    private BluetoothGattServer gattServer;
    private BluetoothLeAdvertiser advertiser;
    private BluetoothGattCharacteristic bleRx;
    private BluetoothGattCharacteristic bleTx;
    private BluetoothDevice bleCentral;
    private final StringBuilder bleBuffer = new StringBuilder();

    @Override
    public void load() {
        p2p = (WifiP2pManager) getContext().getSystemService(Context.WIFI_P2P_SERVICE);
        if (p2p != null) {
            channel = p2p.initialize(getContext(), Looper.getMainLooper(), null);
            registerReceiver();
        }
    }

    private void registerReceiver() {
        if (receiverRegistered) return;
        IntentFilter filter = new IntentFilter();
        filter.addAction(WifiP2pManager.WIFI_P2P_STATE_CHANGED_ACTION);
        filter.addAction(WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION);
        filter.addAction(WifiP2pManager.WIFI_P2P_PEERS_CHANGED_ACTION);
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                String action = intent.getAction();
                if (WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION.equals(action)) {
                    if (p2p == null || channel == null) return;
                    p2p.requestConnectionInfo(channel, new WifiP2pManager.ConnectionInfoListener() {
                        @Override
                        public void onConnectionInfoAvailable(WifiP2pInfo info) {
                            if (info == null || !info.groupFormed) return;
                            if (info.isGroupOwner) {
                                role = "host";
                                startServer();
                            } else if (info.groupOwnerAddress != null) {
                                connectClient(info.groupOwnerAddress.getHostAddress());
                            }
                        }
                    });
                }
            }
        };
        getContext().registerReceiver(receiver, filter);
        receiverRegistered = true;
    }

    @PluginMethod
    public void ensurePermissions(PluginCall call) {
        List<String> need = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.NEARBY_WIFI_DEVICES) != PackageManager.PERMISSION_GRANTED) {
                need.add(Manifest.permission.NEARBY_WIFI_DEVICES);
            }
        }
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            need.add(Manifest.permission.ACCESS_FINE_LOCATION);
        }
        if (Build.VERSION.SDK_INT >= 31) {
            if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
                need.add(Manifest.permission.BLUETOOTH_CONNECT);
            }
            if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_ADVERTISE) != PackageManager.PERMISSION_GRANTED) {
                need.add(Manifest.permission.BLUETOOTH_ADVERTISE);
            }
        }
        if (need.isEmpty()) {
            call.resolve();
            return;
        }
        pendingPermission = call;
        ActivityCompat.requestPermissions(getActivity(), need.toArray(new String[0]), PERMISSION_REQUEST);
    }

    @Override
    public void handleRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.handleRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == PERMISSION_REQUEST && pendingPermission != null) {
            pendingPermission.resolve();
            pendingPermission = null;
        }
    }

    @PluginMethod
    public void wifiHost(PluginCall call) {
        if (p2p == null || channel == null) {
            call.reject("Wi-Fi Direct 不可用");
            return;
        }
        role = "host";
        p2p.createGroup(channel, new WifiP2pManager.ActionListener() {
            @Override
            public void onSuccess() {
                startServer();
                call.resolve();
            }

            @Override
            public void onFailure(int reason) {
                call.reject("创建直连失败：" + reason);
            }
        });
    }

    @PluginMethod
    public void wifiDiscover(PluginCall call) {
        if (p2p == null || channel == null) {
            call.reject("Wi-Fi Direct 不可用");
            return;
        }
        p2p.discoverPeers(channel, new WifiP2pManager.ActionListener() {
            @Override
            public void onSuccess() {
                p2p.requestPeers(channel, peers -> {
                    JSArray array = new JSArray();
                    if (peers != null) {
                        for (WifiP2pDevice device : peers.getDeviceList()) {
                            JSObject item = new JSObject();
                            item.put("name", device.deviceName);
                            item.put("address", device.deviceAddress);
                            item.put("status", device.status);
                            array.put(item);
                        }
                    }
                    JSObject result = new JSObject();
                    result.put("peers", array);
                    notifyListeners("peers", result);
                    call.resolve(result);
                });
            }

            @Override
            public void onFailure(int reason) {
                call.reject("搜索失败：" + reason);
            }
        });
    }

    @PluginMethod
    public void wifiConnect(PluginCall call) {
        String address = call.getString("address");
        if (p2p == null || channel == null) {
            call.reject("Wi-Fi Direct 不可用");
            return;
        }
        if (address == null || address.isEmpty()) {
            call.reject("缺少设备地址");
            return;
        }
        WifiP2pConfig config = new WifiP2pConfig();
        config.deviceAddress = address;
        p2p.connect(channel, config, new WifiP2pManager.ActionListener() {
            @Override
            public void onSuccess() {
                call.resolve();
            }

            @Override
            public void onFailure(int reason) {
                call.reject("连接失败：" + reason);
            }
        });
    }

    @PluginMethod
    public void bleHost(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 31) {
            if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED
                    || ContextCompat.checkSelfPermission(getContext(), Manifest.permission.BLUETOOTH_ADVERTISE) != PackageManager.PERMISSION_GRANTED) {
                call.reject("缺少蓝牙权限");
                return;
            }
        }
        BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        BluetoothAdapter adapter = manager != null ? manager.getAdapter() : null;
        if (adapter == null || !adapter.isEnabled()) {
            call.reject("请先打开蓝牙");
            return;
        }
        try {
            adapter.setName("ResQNet-Phone");
        } catch (Exception ignored) {
            // 改名失败不影响广播
        }
        gattServer = manager.openGattServer(getContext(), bleCallback);
        BluetoothGattService service = new BluetoothGattService(BLE_SERVICE, BluetoothGattService.SERVICE_TYPE_PRIMARY);
        bleRx = new BluetoothGattCharacteristic(
                BLE_RX,
                BluetoothGattCharacteristic.PROPERTY_WRITE | BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE,
                BluetoothGattCharacteristic.PERMISSION_WRITE);
        bleTx = new BluetoothGattCharacteristic(
                BLE_TX,
                BluetoothGattCharacteristic.PROPERTY_NOTIFY,
                BluetoothGattCharacteristic.PERMISSION_READ);
        bleTx.addDescriptor(new BluetoothGattDescriptor(
                BLE_CCCD,
                BluetoothGattDescriptor.PERMISSION_READ | BluetoothGattDescriptor.PERMISSION_WRITE));
        service.addCharacteristic(bleRx);
        service.addCharacteristic(bleTx);
        gattServer.addService(service);
        advertiser = adapter.getBluetoothLeAdvertiser();
        if (advertiser == null) {
            call.reject("设备不支持 BLE 广播");
            return;
        }
        AdvertiseSettings settings = new AdvertiseSettings.Builder()
                .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
                .setConnectable(true)
                .setTimeout(0)
                .build();
        AdvertiseData data = new AdvertiseData.Builder()
                .addServiceUuid(new ParcelUuid(BLE_SERVICE))
                .setIncludeDeviceName(true)
                .build();
        advertiser.startAdvertising(settings, data, advertiseCallback);
        role = "bleHost";
        emitStatus("bleHosting", "ResQNet-Phone");
        call.resolve();
    }

    @PluginMethod
    public void bleSend(PluginCall call) {
        String data = call.getString("data");
        if (data == null || data.isEmpty()) {
            call.reject("空消息");
            return;
        }
        if (gattServer == null || bleCentral == null || bleTx == null) {
            call.reject("没有手机连接");
            return;
        }
        String line = data.endsWith("\n") ? data : data + "\n";
        bleTx.setValue(line.getBytes(StandardCharsets.UTF_8));
        gattServer.notifyCharacteristicChanged(bleCentral, bleTx, false);
        call.resolve();
    }

    private final AdvertiseCallback advertiseCallback = new AdvertiseCallback() {
        @Override
        public void onStartSuccess(AdvertiseSettings settingsInEffect) {
            emitStatus("bleHosting", "广播中");
        }

        @Override
        public void onStartFailure(int errorCode) {
            emitStatus("error", "BLE 广播失败：" + errorCode);
        }
    };

    private final BluetoothGattServerCallback bleCallback = new BluetoothGattServerCallback() {
        @Override
        public void onConnectionStateChange(BluetoothDevice device, int status, int newState) {
            if (newState == BluetoothProfile.STATE_CONNECTED) {
                bleCentral = device;
                emitStatus("bleHosting", "已连接 " + device.getAddress());
            } else if (newState == BluetoothProfile.STATE_DISCONNECTED && device.equals(bleCentral)) {
                bleCentral = null;
                emitStatus("bleHosting", "手机已断开，等待重连");
            }
        }

        @Override
        public void onCharacteristicWriteRequest(BluetoothDevice device, int requestId, BluetoothGattCharacteristic characteristic,
                                                 boolean preparedWrite, boolean responseNeeded, int offset, byte[] value) {
            if (characteristic.getUuid().equals(BLE_RX) && value != null) {
                bleCentral = device;
                bleBuffer.append(new String(value, StandardCharsets.UTF_8));
                int index;
                while ((index = bleBuffer.indexOf("\n")) >= 0) {
                    String line = bleBuffer.substring(0, index).trim();
                    bleBuffer.delete(0, index + 1);
                    if (!line.isEmpty()) {
                        JSObject data = new JSObject();
                        data.put("data", line);
                        notifyListeners("message", data);
                    }
                }
            }
            if (responseNeeded && gattServer != null) {
                gattServer.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, offset, value);
            }
        }

        @Override
        public void onDescriptorWriteRequest(BluetoothDevice device, int requestId, BluetoothGattDescriptor descriptor,
                                             boolean preparedWrite, boolean responseNeeded, int offset, byte[] value) {
            if (descriptor.getUuid().equals(BLE_CCCD)) {
                bleCentral = device;
                if (responseNeeded && gattServer != null) {
                    gattServer.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, offset, value);
                }
            }
        }
    };

    private void stopBle() {
        if (advertiser != null) {
            try {
                advertiser.stopAdvertising(advertiseCallback);
            } catch (Exception ignored) {}
            advertiser = null;
        }
        if (gattServer != null) {
            try {
                gattServer.close();
            } catch (Exception ignored) {}
            gattServer = null;
        }
        bleCentral = null;
        bleRx = null;
        bleTx = null;
        bleBuffer.setLength(0);
    }

    private synchronized void startServer() {        if (server != null) return;
        io.execute(() -> {
            try {
                server = new ServerSocket(PORT);
                emitStatus("hosting", "192.168.49.1:" + PORT);
                while (server != null && !server.isClosed()) {
                    Socket socket = server.accept();
                    clients.add(socket);
                    listen(socket, true);
                }
            } catch (Exception error) {
                emitStatus("error", error.getMessage());
            }
        });
    }

    private synchronized void connectClient(String host) {
        if (clientSocket != null && clientSocket.isConnected()) return;
        io.execute(() -> {
            try {
                Socket socket = new Socket(host, PORT);
                clientSocket = socket;
                role = "client";
                emitStatus("connected", host);
                listen(socket, false);
            } catch (Exception error) {
                emitStatus("error", "连接主机失败：" + error.getMessage());
            }
        });
    }

    private void listen(Socket socket, boolean isHost) {
        io.execute(() -> {
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    if (line.isEmpty()) continue;
                    JSObject data = new JSObject();
                    data.put("data", line);
                    notifyListeners("message", data);
                    if (isHost) relay(line, socket);
                }
            } catch (Exception ignored) {
                // 断开
            }
        });
    }

    private void relay(String line, Socket from) {
        synchronized (clients) {
            for (Socket target : clients) {
                if (target == from) continue;
                write(target, line);
            }
        }
    }

    @PluginMethod
    public void send(PluginCall call) {
        String data = call.getString("data");
        if (data == null || data.isEmpty()) {
            call.reject("空消息");
            return;
        }
        String line = data.endsWith("\n") ? data : data + "\n";
        if (server != null) {
            synchronized (clients) {
                for (Socket target : clients) write(target, line);
            }
            call.resolve();
            return;
        }
        if (clientSocket != null) {
            write(clientSocket, line);
            call.resolve();
            return;
        }
        call.reject("未连接");
    }

    private void write(Socket socket, String line) {
        try {
            PrintWriter writer = new PrintWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8), true);
            writer.print(line);
            writer.flush();
        } catch (Exception ignored) {
            // 忽略写失败
        }
    }

    private void emitStatus(String state, String detail) {
        JSObject data = new JSObject();
        data.put("state", state);
        data.put("detail", detail);
        data.put("role", role);
        notifyListeners("status", data);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        stopBle();
        closeAll();
        if (p2p != null && channel != null) {
            p2p.removeGroup(channel, new WifiP2pManager.ActionListener() {
                @Override public void onSuccess() {}
                @Override public void onFailure(int reason) {}
            });
        }
        emitStatus("idle", "");
        call.resolve();
    }

    private void closeAll() {
        try {
            if (server != null) server.close();
        } catch (Exception ignored) {}
        server = null;
        for (Socket socket : clients) {
            try { socket.close(); } catch (Exception ignored) {}
        }
        clients.clear();
        if (clientSocket != null) {
            try { clientSocket.close(); } catch (Exception ignored) {}
        }
        clientSocket = null;
        role = "idle";
    }

    @Override
    protected void handleOnDestroy() {
        closeAll();
        if (receiverRegistered && receiver != null) {
            try {
                getContext().unregisterReceiver(receiver);
            } catch (Exception ignored) {}
            receiverRegistered = false;
        }
        super.handleOnDestroy();
    }
}