package com.quotation.app;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

/**
 * 报价单原生分享。
 * 图片由前端渲染后写入应用缓存目录，这里只负责把文件交给微信。
 */
@CapacitorPlugin(name = "ExportNative")
public class ExportPlugin extends Plugin {

    private static final String WECHAT_PKG = "com.tencent.mm";
    // 微信「发送给朋友」入口
    private static final String WECHAT_SHARE_IMG_UI = "com.tencent.mm.ui.tools.ShareImgUI";

    /**
     * 直接拉起微信「发送给朋友」并带上图片。
     * 参数 uri：Filesystem.writeFile 返回的 file:// 地址（位于 cache 目录）。
     * 未安装微信时 reject("WECHAT_NOT_INSTALLED")，前端退回系统分享面板。
     */
    @PluginMethod
    public void shareToWeChat(PluginCall call) {
        String raw = call.getString("uri");
        if (raw == null || raw.isEmpty()) {
            call.reject("缺少图片地址");
            return;
        }
        try {
            String path = Uri.parse(raw).getPath();
            File file = new File(path != null ? path : raw);
            if (!file.exists()) {
                call.reject("图片文件不存在");
                return;
            }
            Uri contentUri = FileProvider.getUriForFile(
                getContext(), getContext().getPackageName() + ".fileprovider", file);

            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setType("image/png");
            intent.putExtra(Intent.EXTRA_STREAM, contentUri);
            intent.setClipData(ClipData.newRawUri("报价单", contentUri));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            // 1) 直达「发送给朋友」
            intent.setComponent(new ComponentName(WECHAT_PKG, WECHAT_SHARE_IMG_UI));
            if (tryStart(intent)) { call.resolve(ok("friend")); return; }

            // 2) 微信改了入口类名：限定微信包，由微信自己选择入口
            intent.setComponent(null);
            intent.setPackage(WECHAT_PKG);
            if (tryStart(intent)) { call.resolve(ok("package")); return; }

            call.reject("未安装微信", "WECHAT_NOT_INSTALLED");
        } catch (Exception e) {
            call.reject("分享失败: " + e.getMessage(), e);
        }
    }

    private boolean tryStart(Intent intent) {
        try {
            getActivity().startActivity(intent);
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
    }

    private JSObject ok(String via) {
        JSObject r = new JSObject();
        r.put("via", via);
        return r;
    }
}
