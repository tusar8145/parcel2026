import 'package:df_core/df_core.dart';
import 'package:flutter/material.dart';

import 'home.dart';
import 'ops.dart';

/// The returns at this hub (GET /hub-desk/returns-summary): held here with their next step, on the way to the central
/// hub, and the planned return runs to send out (POST /returns/runs/:id/dispatch), as on Courier Operations › Scan desk.
Future<Map<String, dynamic>> loadReturnsSummary() async =>
    ((await Api.get('/hub-desk/returns-summary', {if (Ops.hubId != null) 'hubId': Ops.hubId})) as Map).cast<String, dynamic>();

/// One line for the Returns group on the Scan tab: "3 held here · next: send to the central hub".
String returnsLine(Map<String, dynamic> s) {
  final waiting = (s['waiting'] as Map?) ?? {};
  final n = toNum(waiting['count']).toInt();
  final coming = toNum((s['coming'] as Map?)?['count']).toInt();
  final runs = toNum(s['plannedRuns']).toInt();
  final parts = <String>[
    n == 0 ? 'No return held here' : '$n held here · next: ${waiting['next'] == 'TRANSFER' ? 'Return transfer' : 'Return rider assign'}',
    if (s['isCentral'] == true && coming > 0) '$coming on the way',
    if (runs > 0) '$runs run${runs == 1 ? '' : 's'} to send out',
  ];
  return parts.join(' · ');
}

class ReturnsHubPage extends StatefulWidget {
  const ReturnsHubPage({super.key});
  @override
  State<ReturnsHubPage> createState() => _ReturnsHubPageState();
}

class _ReturnsHubPageState extends State<ReturnsHubPage> {
  final _loader = GlobalKey<LoaderState<(Map<String, dynamic>, List<Map<String, dynamic>>)>>();
  String? _sending;

  Future<(Map<String, dynamic>, List<Map<String, dynamic>>)> _load() async {
    final summary = await loadReturnsSummary();
    final runs = (((await Api.get('/hub-desk/return-runs', {if (Ops.hubId != null) 'hubId': Ops.hubId})) as Map)['items'] as List? ?? []).cast<Map<String, dynamic>>();
    return (summary, runs);
  }

  Future<void> _sendOut(Map<String, dynamic> run) async {
    if (!await confirm(context, title: 'Send out ${run['number']}?', message: '${count(run['parcels'])} parcel(s) for ${(run['merchant'] as Map?)?['name'] ?? 'the merchant'} leave with ${run['rider'] ?? 'the rider'}.', yes: 'Send out')) return;
    setState(() => _sending = '${run['id']}');
    try {
      await Api.post('/returns/runs/${Uri.encodeComponent('${run['id']}')}/dispatch', {});
      Beep.ok();
      if (mounted) snack(context, '${run['number']} is out with its rider.');
      opsChanged.value++;
      await _loader.currentState?.reload();
    } on ApiError catch (e) {
      Beep.error();
      if (mounted) snack(context, e.message);
    } finally {
      if (mounted) setState(() => _sending = null);
    }
  }

  Widget _count(String label, int n, Color color) => Expanded(
    child: Panel(
      child: Column(
        children: [
          Text('$n', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: n > 0 ? color : muted)),
          Text(label, textAlign: TextAlign.center, style: const TextStyle(color: muted, fontSize: 12)),
        ],
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Returns at ${Ops.hubName}')),
      body: Loader<(Map<String, dynamic>, List<Map<String, dynamic>>)>(
        key: _loader,
        load: _load,
        builder: (context, data, reload) {
          final (s, runs) = data;
          final waiting = (s['waiting'] as Map?) ?? {};
          final items = ((waiting['items'] as List?) ?? []).cast<Map>();
          final coming = ((((s['coming'] as Map?) ?? {})['items'] as List?) ?? []).cast<Map>();
          final central = s['centralHub'] as Map?;
          final toTransfer = waiting['next'] == 'TRANSFER';
          return RefreshIndicator(
            onRefresh: reload,
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Text(
                  central == null ? 'No central hub is set yet (super admin › Platform settings).' : (s['isCentral'] == true ? 'This is the central hub: returns are put on runs here.' : 'Central hub: ${central['name']}. Returns held here go there first.'),
                  style: const TextStyle(color: muted),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    _count('Held here', items.length, warn),
                    if (s['isCentral'] == true) _count('On the way', coming.length, brand),
                    _count('Runs to send out', runs.length, brand),
                    _count('Out for return', toNum(s['outForReturn']).toInt(), good),
                  ],
                ),
                const SizedBox(height: 8),
                Text('Planned return runs', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
                const SizedBox(height: 6),
                if (runs.isEmpty)
                  const Padding(padding: EdgeInsets.only(bottom: 10), child: Text('No planned run. Return rider assign makes one per merchant and rider.', style: TextStyle(color: muted)))
                else
                  for (final r in runs)
                    Panel(
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('${r['number']} · ${(r['merchant'] as Map?)?['name'] ?? ''}', style: const TextStyle(fontWeight: FontWeight.w800)),
                                Text('${r['rider'] ?? 'No rider'} · ${count(r['parcels'])} parcel(s)', style: const TextStyle(color: muted)),
                              ],
                            ),
                          ),
                          FilledButton(onPressed: _sending != null || r['rider'] == null ? null : () => _sendOut(r), child: Text(_sending == '${r['id']}' ? 'Sending…' : 'Send out')),
                        ],
                      ),
                    ),
                const SizedBox(height: 8),
                Text(
                  items.isEmpty ? 'Held here' : 'Held here · next: ${toTransfer ? 'Return transfer' : 'Return rider assign'}',
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 6),
                if (items.isEmpty) const Text('No return held at this hub.', style: TextStyle(color: muted)),
                for (final p in items) _parcel(p),
                if (coming.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text('On the way here · receive with Receive at hub', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 6),
                  for (final p in coming) _parcel(p),
                ],
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _parcel(Map p) => Panel(
    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('${p['trackingId']}', style: const TextStyle(fontWeight: FontWeight.w800)),
        Text([p['merchant'], p['reason']].where((x) => x != null && '$x'.isNotEmpty).join(' · '), style: const TextStyle(color: muted)),
      ],
    ),
  );
}

/// What Return rider assign scans with: the rider (none when the return is completed at once), the reason for parcels
/// without one, and whether each scan completes the return.
class ReturnAssignChoice {
  const ReturnAssignChoice({required this.complete, required this.riderId, required this.riderLabel, required this.reason});
  final bool complete;
  final String? riderId;
  final String? riderLabel;
  final String reason;
}

/// Return rider assign, set up once before scanning (as the Scan desk on Courier Operations):
/// "Return complete too" (off by default: the parcel joins the rider's return run; on: it is returned to its merchant
/// at once and the rider is optional), the rider, and the reason. [pickRider] returns (id, label) or null.
class ReturnAssignSetupPage extends StatefulWidget {
  const ReturnAssignSetupPage({super.key, required this.pickRider, required this.reasons, this.hubNote});
  final Future<(String, String)?> Function(BuildContext context) pickRider;
  final List<String> reasons;
  /// The hub line under the title (e.g. "At Gulshan Hub"), when there is one.
  final String? hubNote;

  @override
  State<ReturnAssignSetupPage> createState() => _ReturnAssignSetupPageState();
}

class _ReturnAssignSetupPageState extends State<ReturnAssignSetupPage> {
  var complete = false;
  String? riderId;
  String? riderLabel;
  late String reason = widget.reasons.isNotEmpty ? widget.reasons.first : 'Returned to merchant';

  @override
  Widget build(BuildContext context) {
    final canStart = complete || riderId != null;
    return Scaffold(
      appBar: AppBar(title: const Text('Return rider assign')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
        children: [
          if (widget.hubNote != null) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(widget.hubNote!, style: const TextStyle(color: muted))),
          Card(
            margin: EdgeInsets.zero,
            child: SwitchListTile(
              value: complete,
              onChanged: (v) => setState(() => complete = v),
              title: const Text('Return complete too', style: TextStyle(fontWeight: FontWeight.w600)),
              subtitle: Text(complete
                  ? 'On: each scanned parcel is returned to its merchant at once. The rider is optional.'
                  : 'Off: each scanned parcel joins the rider\'s return run; the rider returns it to the merchant.'),
            ),
          ),
          const SizedBox(height: 12),
          Card(
            margin: EdgeInsets.zero,
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.two_wheeler_outlined),
                  title: Text(complete ? 'Rider (optional)' : 'Rider taking the returns'),
                  subtitle: Text(riderLabel ?? (complete ? 'No rider' : 'Choose the rider')),
                  trailing: riderId != null && complete
                      ? IconButton(tooltip: 'No rider', icon: const Icon(Icons.close), onPressed: () => setState(() => (riderId = null, riderLabel = null)))
                      : const Icon(Icons.chevron_right),
                  onTap: () async {
                    final r = await widget.pickRider(context);
                    if (r != null && mounted) setState(() => (riderId = r.$1, riderLabel = r.$2));
                  },
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.notes_outlined),
                  title: const Text('Reason (for parcels without one)'),
                  subtitle: Text(reason),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () async {
                    final r = await pickFromList(context, title: 'Reason (for parcels without one)', items: widget.reasons, selected: reason);
                    if (r != null && mounted) setState(() => reason = r);
                  },
                ),
              ],
            ),
          ),
          if (complete && riderId == null)
            const Padding(
              padding: EdgeInsets.only(top: 10),
              child: Text('Without a rider no rider is paid for these returns.', style: TextStyle(color: muted, fontSize: 13)),
            ),
        ],
      ),
      bottomNavigationBar: Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
        child: FilledButton.icon(
          icon: const Icon(Icons.qr_code_scanner),
          label: Text(canStart ? 'Start scanning' : 'Choose the rider'),
          onPressed: canStart ? () => Navigator.of(context).pop(ReturnAssignChoice(complete: complete, riderId: riderId, riderLabel: riderLabel, reason: reason)) : null,
        ),
      ),
    );
  }
}

/// Opens the Return rider assign setup; null when the user goes back.
Future<ReturnAssignChoice?> returnAssignSetup(BuildContext context, {required Future<(String, String)?> Function(BuildContext) pickRider, required List<String> reasons, String? hubNote}) =>
    Navigator.of(context).push<ReturnAssignChoice>(MaterialPageRoute(builder: (_) => ReturnAssignSetupPage(pickRider: pickRider, reasons: reasons, hubNote: hubNote)));
