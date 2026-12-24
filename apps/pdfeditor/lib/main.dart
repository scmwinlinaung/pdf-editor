// pdfeditor Android app — a focused WebView shell around pdfeditor.asia.
// The site is a 100% client-side PDF toolkit, so the shell's job is to make
// the browser APIs the site relies on work inside the WebView, plus the
// native polish a store APK is expected to have:
//   • launcher icon + branded native splash (flutter_launcher_icons /
//     flutter_native_splash — configured in pubspec.yaml)
//   • edge-to-edge brand status bar, no browser chrome
//   • pull-to-refresh, hardware/gesture back that navigates history first
//   • a native offline screen with retry (never a raw browser error page)
//   • <input type="file"> pickers (tool uploads) — handled by
//     flutter_inappwebview's file-chooser support
//   • client-generated downloads (tool outputs are blob: URLs) — fetched via
//     JS and handed to the Android share sheet ("Save to Files", Gmail, …)
//   • window.open (Google Drive OAuth popup) — routed to the system browser
//     for v1 (hosting the popup window in-app is a later iteration)

import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import 'dart:developer' as developer;

const kStartUrl = 'https://pdfeditor.asia/';
const kBrand = Color(0xFF2563EB);

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.dark,
    systemNavigationBarColor: Colors.white,
    systemNavigationBarIconBrightness: Brightness.dark,
  ));
  runApp(const PdfeditorApp());
}

class PdfeditorApp extends StatelessWidget {
  const PdfeditorApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'pdfeditor',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: kBrand),
        useMaterial3: true,
      ),
      home: const BrowserScreen(),
    );
  }
}

class BrowserScreen extends StatefulWidget {
  const BrowserScreen({super.key});

  @override
  State<BrowserScreen> createState() => _BrowserScreenState();
}

class _BrowserScreenState extends State<BrowserScreen> {
  InAppWebViewController? _controller;
  late final PullToRefreshController _pullToRefresh;
  bool _loading = true;
  bool _offline = false;
  double _progress = 0;

  @override
  void initState() {
    super.initState();
    _pullToRefresh = PullToRefreshController(
      settings: PullToRefreshSettings(enabled: true, color: kBrand),
      onRefresh: () async {
        if (mounted && _offline) {
          await _retry();
        } else {
          await _controller?.reload();
        }
      },
    );
  }

  Future<void> _loadStart() async {
    if (mounted) {
      setState(() {
        _loading = true;
        _offline = false;
      });
    }
  }

  void _markOffline() {
    if (mounted && !_offline) setState(() => _offline = true);
  }

  Future<void> _retry() async {
    await _loadStart();
    await _controller?.loadUrl(urlRequest: URLRequest(url: WebUri(kStartUrl)));
  }

  Future<void> _downloadBlob(String blobUrl, String suggestedName) async {
    const js = """
      async function(args) {
        try {
          const res = await fetch(args.url);
          const blob = await res.blob();
          const buf = await blob.arrayBuffer();
          let binary = '';
          const bytes = new Uint8Array(buf);
          const chunk = 0x8000;
          for (let i = 0; i < bytes.length; i += chunk) {
            binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
          }
          return { ok: true, base64: btoa(binary) };
        } catch (e) {
          return { ok: false, error: String(e) };
        }
      }
    """;
    final result = await _controller?.callAsyncJavaScript(
      functionBody: js,
      arguments: {'url': blobUrl},
    );
    final payload = result?.value;
    if (payload is Map && payload['ok'] == true && payload['base64'] is String) {
      final bytes = base64Decode(payload['base64'] as String);
      final dir = await getTemporaryDirectory();
      final safeName = (suggestedName.isEmpty ? 'download' : suggestedName)
          .replaceAll(RegExp(r'[\\/:*?"<>|]+'), '-');
      final file = File('${dir.path}/$safeName');
      await file.writeAsBytes(bytes, mode: FileMode.write);
      if (!mounted) return;
      await SharePlus.instance.share(
        ShareParams(files: [XFile(file.path, name: safeName)], text: safeName),
      );
    } else {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not download the file in the app — opening in your browser instead.')),
      );
    }
  }

  Future<void> launchExternal(String urlString) async {
    try {
      final url = WebUri(urlString);
      if (await canLaunchUrl(url)) {
        await launchUrl(url, mode: LaunchMode.externalApplication);
      }
    } catch (e) {
      developer.log('launchExternal failed: $e');
    }
  }

  bool _isAdHost(String host) {
    return host.contains('doubleclick') ||
        host.contains('googlesyndication') ||
        host.contains('googleadservices') ||
        host.contains('google-analytics') ||
        host.contains('adservice.google') ||
        host.contains('adtrafficquality');
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        final controller = _controller;
        if (controller != null && await controller.canGoBack()) {
          await controller.goBack();
        }
      },
      child: Scaffold(
        // top safe-area inset respected: the site's sticky header must
        // render BELOW the status bar / Dynamic Island, not under it
        body: SafeArea(
          top: true,
          bottom: false,
          child: _offline ? _offlineView() : _webView(),
        ),
      ),
    );
  }

  Widget _webView() {
    return SafeArea(
      top: false,
      child: Column(
        children: [
          Expanded(
            child: InAppWebView(
              initialUrlRequest: URLRequest(url: WebUri(kStartUrl)),
              initialSettings: InAppWebViewSettings(
                javaScriptEnabled: true,
                domStorageEnabled: true,
                databaseEnabled: true,
                supportMultipleWindows: true,
                transparentBackground: false,
                useHybridComposition: true,
                // the site keeps autosaved drafts in IndexedDB/localStorage
                cacheMode: CacheMode.LOAD_DEFAULT,
                disableDefaultErrorPage: true,
              ),
              pullToRefreshController: _pullToRefresh,
              onWebViewCreated: (controller) => _controller = controller,
              onLoadStart: (controller, url) {
                developer.log('NAV-START: $url');
                _loadStart();
              },
              onLoadStop: (controller, url) async {
                _pullToRefresh.endRefreshing();
                if (mounted) setState(() => _loading = false);
              },
              onProgressChanged: (_, progress) {
                if (mounted) setState(() => _progress = progress / 100);
              },
              onReceivedError: (controller, request, error) {
                // main-frame failures only — subresources 404 all the time
                if (request.isForMainFrame == true) _markOffline();
              },
              shouldOverrideUrlLoading: (controller, navAction) async {
                final url = navAction.request.url;
                developer.log('NAV-OVERRIDE[${navAction.navigationType}]: $url');
                if (url == null) return NavigationActionPolicy.ALLOW;
                final scheme = url.scheme.toLowerCase();
                // mail/tel/intent/whatsapp/… go to the OS
                if (scheme != 'http' && scheme != 'https' && scheme != 'blob' && scheme != 'data') {
                  await launchExternal(url.toString());
                  return NavigationActionPolicy.CANCEL;
                }
                final host = url.host.toLowerCase();
                // ad/tracker traffic never leaves the webview — opening it
                // presents a browser sheet over the app (seen on iOS)
                if (_isAdHost(host)) return NavigationActionPolicy.CANCEL;
                // off-site links open in the system browser; the app stays on-site
                if (!host.endsWith('pdfeditor.asia') &&
                    !host.contains('accounts.google.com') &&
                    !host.contains('googleapis.com')) {
                  await launchExternal(url.toString());
                  return NavigationActionPolicy.CANCEL;
                }
                return NavigationActionPolicy.ALLOW;
              },
              onCreateWindow: (controller, createWindowAction) async {
                developer.log('POPUP: ${createWindowAction.request.url}');
                // window.open: ads/consent/analytics fire popups constantly —
                // swallow everything except the Google OAuth popup, which
                // goes to the system browser
                final url = createWindowAction.request.url;
                final host = url?.host.toLowerCase() ?? '';
                if (host.contains('accounts.google.com') && url != null) {
                  await launchExternal(url.toString());
                }
                return true;
              },
              onDownloadStartRequest: (controller, request) {
                final url = request.url.toString();
                final name = request.suggestedFilename ?? 'download';
                if (url.startsWith('blob:')) {
                  _downloadBlob(url, name);
                } else {
                  launchExternal(url);
                }
              },
              onPermissionRequest: (controller, request) async {
                return PermissionResponse(
                  resources: request.resources,
                  action: PermissionResponseAction.GRANT,
                );
              },
            ),
          ),
          if (_loading && _progress < 1)
            LinearProgressIndicator(
              value: _progress > 0 ? _progress : null,
              backgroundColor: kBrand.withValues(alpha: 0.15),
              valueColor: const AlwaysStoppedAnimation(kBrand),
              minHeight: 3,
            ),
        ],
      ),
    );
  }

  Widget _offlineView() {
    return Container(
      color: Colors.white,
      width: double.infinity,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.cloud_off_rounded, size: 72, color: Colors.grey.shade400),
          const SizedBox(height: 16),
          const Text(
            'You are offline',
            style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 8),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 32),
            child: Text(
              'pdfeditor works on your device, but it needs one connection to load the tools.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Colors.grey.shade600, height: 1.4),
            ),
          ),
          const SizedBox(height: 24),
          FilledButton.icon(
            onPressed: _retry,
            icon: const Icon(Icons.refresh_rounded),
            label: const Text('Try again'),
          ),
        ],
      ),
    );
  }
}
