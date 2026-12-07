import 'package:df_core/df_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:geolocator/geolocator.dart';

/// Who is signed in and where they work: GET /ops/overview (what they may do, their hubs, the day's numbers)
/// and the hub chosen on this phone (kept for the next start).
class Ops {
  static const _storage = FlutterSecureStorage();
  static Map<String, dynamic>? overview;

  /// The hub this phone works at (scan desk, counts, cash).
  static final hub = ValueNotifier<Map<String, dynamic>?>(null);

  static Map<String, dynamic> get _me => (overview?['me'] as Map?)?.cast<String, dynamic>() ?? {};
  static Map<String, dynamic> get can => (_me['can'] as Map?)?.cast<String, dynamic>() ?? {};
  static bool allowed(String what) => can[what] == true;

  /// The hubs this person works at: a Hub Manager's own hubs (me.hubs), all hubs for operations managers.
  static List<Map<String, dynamic>> get hubs => ((_me['hubs'] as List?) ?? (overview?['hubs'] as List?) ?? []).cast<Map<String, dynamic>>();
  static String? get hubId => hub.value?['id'] as String?;
  static String get hubName => '${hub.value?['name'] ?? 'Choose a hub'}';
  static bool get isManager => ((_me['roles'] as List?) ?? []).contains('OPS_MANAGER');

  /// Operations managers, super admins and Hub Managers add riders and set their passwords here (Riders).
  static bool get addsRiders => allowed('manageRiders') || ((_me['roles'] as List?) ?? []).contains('HUB_OPERATOR');

  static Future<void> load() async {
    overview = (await Api.get('/ops/overview') as Map).cast<String, dynamic>();
    if (hubId != null && hubs.any((h) => h['id'] == hubId)) return;
    // Several hubs: the nearest one to the phone (still changeable from the hub button).
    final nearest = await _nearestHub();
    if (nearest != null) return choose(nearest);
    String? saved;
    try {
      saved = await _storage.read(key: 'ops.hub');
    } catch (_) {}
    final match = hubs.where((h) => h['id'] == saved).toList();
    if (match.isNotEmpty) {
      hub.value = match.first;
    } else if (hubs.length == 1) {
      hub.value = hubs.first;
    }
  }

  /// The person's hub nearest to the phone (hubs with a map location), or null (one hub, no position, no permission).
  static Future<Map<String, dynamic>?> _nearestHub() async {
    final placed = hubs.where((h) => h['lat'] is num && h['lng'] is num).toList();
    if (hubs.length < 2 || placed.isEmpty) return null;
    try {
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) return null;
      final p = await Geolocator.getLastKnownPosition() ??
          await Geolocator.getCurrentPosition(locationSettings: const LocationSettings(accuracy: LocationAccuracy.medium, timeLimit: Duration(seconds: 10)));
      Map<String, dynamic>? best;
      double? bestMeters;
      for (final h in placed) {
        final m = Geolocator.distanceBetween(p.latitude, p.longitude, (h['lat'] as num).toDouble(), (h['lng'] as num).toDouble());
        if (bestMeters == null || m < bestMeters) {
          best = h;
          bestMeters = m;
        }
      }
      return best;
    } catch (_) {
      return null;
    }
  }

  static Future<void> choose(Map<String, dynamic> h) async {
    hub.value = h;
    try {
      await _storage.write(key: 'ops.hub', value: '${h['id']}');
    } catch (_) {}
  }

  static void reset() {
    overview = null;
    hub.value = null;
  }
}

/// Lets the person pick their hub (search by name or code); returns true when one was chosen.
Future<bool> pickHub(BuildContext context) async {
  final hubs = Ops.hubs;
  if (hubs.isEmpty) {
    snack(context, 'No hubs found for your account.');
    return false;
  }
  final id = await pickFromList(
    context,
    title: 'Which hub are you working at?',
    items: hubs.map((h) => '${h['id']}').toList(),
    selected: Ops.hubId,
    labelOf: (id) {
      final h = hubs.firstWhere((h) => h['id'] == id);
      return '${h['name']} (${h['code']})';
    },
  );
  if (id == null) return false;
  await Ops.choose(hubs.firstWhere((h) => h['id'] == id));
  return true;
}

/// Riders to choose from (the hub's active riders first, online first, then the least busy).
Future<String?> pickRider(BuildContext context, {String title = 'Choose the rider', bool allHubs = false}) async =>
    (await pickRiderLabelled(context, title: title, allHubs: allHubs))?.$1;

/// [pickRider] with the chosen rider's label: (id, label).
Future<(String, String)?> pickRiderLabelled(BuildContext context, {String title = 'Choose the rider', bool allHubs = false}) async {
  List<Map<String, dynamic>> riders;
  try {
    riders = ((await Api.get('/riders', {'active': 'true', if (!allHubs && Ops.hubId != null) 'hubId': Ops.hubId})) as List).cast<Map<String, dynamic>>();
  } catch (e) {
    if (context.mounted) snack(context, errorText(e));
    return null;
  }
  if (!context.mounted) return null;
  if (riders.isEmpty) {
    snack(context, 'No active riders at ${Ops.hubName}.');
    return null;
  }
  const rank = {'ONLINE': 0, 'ON_BREAK': 1, 'OFFLINE': 2};
  riders.sort((a, b) {
    final s = (rank[a['status']] ?? 3).compareTo(rank[b['status']] ?? 3);
    return s != 0 ? s : toNum(a['openTasks']).compareTo(toNum(b['openTasks']));
  });
  final id = await pickFromList(
    context,
    title: title,
    items: riders.map((r) => '${r['id']}').toList(),
    labelOf: (id) {
      final r = riders.firstWhere((r) => r['id'] == id);
      return '${r['label']} · ${humanize('${r['status']}')} · ${count(r['openTasks'])} open';
    },
  );
  return id == null ? null : (id, '${riders.firstWhere((r) => r['id'] == id)['label']}');
}
