import 'package:df_core/df_core.dart';
import 'package:flutter/material.dart';

import 'ops.dart';

/// Riders › Rider report: one row per rider for Dhaka days (today by default): deliveries assigned, out for delivery,
/// delivered, failed, success rate, pickups done, COD collected and cash still with the rider; totals on top.
/// GET /reports/riders (operations: every rider, a hub filter; Hub Managers: their own hubs, as the server limits it)
/// or GET /franchise/riders/report (a franchise: its own riders).
class RiderReportPage extends StatefulWidget {
  const RiderReportPage({super.key, this.franchise = false});
  final bool franchise;
  @override
  State<RiderReportPage> createState() => _RiderReportPageState();
}

/// Today in Dhaka (the report's days are Dhaka days).
DateTime _dhakaToday() {
  final d = DateTime.now().toUtc().add(const Duration(hours: 6));
  return DateTime(d.year, d.month, d.day);
}

String _day(DateTime d) => '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
String _short(DateTime d) => '${d.day} ${const ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.month - 1]}';

class _RiderReportPageState extends State<RiderReportPage> {
  late DateTime _from = _dhakaToday();
  late DateTime _to = _dhakaToday();
  String? _hubId; // null: every hub the person may see
  late Future<Map<String, dynamic>> _data = _load();

  Future<Map<String, dynamic>> _load() async {
    final q = {'from': _day(_from), 'to': _day(_to), if (!widget.franchise && _hubId != null) 'hubId': _hubId};
    final r = await Api.get(widget.franchise ? '/franchise/riders/report' : '/reports/riders', q);
    return (r as Map).cast<String, dynamic>();
  }

  void _reload() => setState(() => _data = _load());

  void _range(DateTime from, DateTime to) {
    _from = from;
    _to = to;
  }

  String get _rangeLabel {
    final today = _dhakaToday();
    if (_from == _to) {
      if (_from == today) return 'Today';
      if (_from == today.subtract(const Duration(days: 1))) return 'Yesterday';
      return _short(_from);
    }
    if (_to == today && _from == today.subtract(const Duration(days: 6))) return 'Last 7 days';
    return '${_short(_from)} – ${_short(_to)}';
  }

  Future<void> _pickDates() async {
    final today = _dhakaToday();
    final choice = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final o in const ['Today', 'Yesterday', 'Last 7 days', 'Choose dates…'])
              ListTile(title: Text(o), trailing: o == _rangeLabel ? const Icon(Icons.check, color: brand) : null, onTap: () => Navigator.pop(context, o)),
          ],
        ),
      ),
    );
    if (choice == null || !mounted) return;
    switch (choice) {
      case 'Today':
        _range(today, today);
      case 'Yesterday':
        final y = today.subtract(const Duration(days: 1));
        _range(y, y);
      case 'Last 7 days':
        _range(today.subtract(const Duration(days: 6)), today);
      default:
        final r = await showDateRangePicker(
          context: context,
          firstDate: today.subtract(const Duration(days: 365)),
          lastDate: today,
          initialDateRange: DateTimeRange(start: _from, end: _to),
          helpText: 'Up to 31 days',
        );
        if (r == null || !mounted) return;
        if (r.end.difference(r.start).inDays > 31) return snack(context, 'Choose up to 31 days.');
        _range(r.start, r.end);
    }
    _reload();
  }

  Future<void> _pickHub() async {
    final hubs = Ops.hubs;
    final id = await pickFromList(
      context,
      title: 'Which hub?',
      items: ['', ...hubs.map((h) => '${h['id']}')],
      selected: _hubId ?? '',
      labelOf: (id) {
        if (id.isEmpty) return 'All hubs';
        final h = hubs.firstWhere((h) => h['id'] == id);
        return '${h['name']} (${h['code']})';
      },
    );
    if (id == null || !mounted) return;
    _hubId = id.isEmpty ? null : id;
    _reload();
  }

  @override
  Widget build(BuildContext context) {
    final hubs = widget.franchise ? const <Map<String, dynamic>>[] : Ops.hubs;
    final hubName = _hubId == null ? 'All hubs' : '${hubs.where((h) => h['id'] == _hubId).firstOrNull?['name'] ?? 'Hub'}';
    return Scaffold(
      appBar: AppBar(title: const Text('Rider report')),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            color: Colors.white,
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                ActionChip(avatar: const Icon(Icons.calendar_today_outlined, size: 16), label: Text(_rangeLabel), onPressed: _pickDates),
                if (hubs.length > 1) ActionChip(avatar: const Icon(Icons.warehouse_outlined, size: 16), label: Text(hubName), onPressed: _pickHub),
              ],
            ),
          ),
          const Divider(height: 1),
          Expanded(
            child: FutureBuilder<Map<String, dynamic>>(
              future: _data,
              builder: (context, snap) {
                if (snap.hasError) return ErrorView(message: errorText(snap.error!), onRetry: _reload);
                if (!snap.hasData) return const Center(child: CircularProgressIndicator());
                final d = snap.data!;
                final items = ((d['items'] as List?) ?? []).cast<Map<String, dynamic>>();
                final t = (d['totals'] as Map?)?.cast<String, dynamic>() ?? {};
                return RefreshIndicator(
                  onRefresh: () async {
                    _reload();
                    await _data;
                  },
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(12, 12, 12, 24),
                    children: [
                      _Totals(t),
                      const SizedBox(height: 12),
                      if (items.isEmpty)
                        const EmptyView(icon: Icons.two_wheeler, text: 'No active riders here.')
                      else
                        _Table(items: items, totals: t, showHub: !widget.franchise && _hubId == null && hubs.length > 1),
                      const SizedBox(height: 8),
                      const Text('Counts are parcels in the chosen days (Dhaka time). Cash held is now, not for the days.', style: TextStyle(color: muted, fontSize: 12)),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

/// The day's numbers across all riders, as small cards.
class _Totals extends StatelessWidget {
  const _Totals(this.t);
  final Map<String, dynamic> t;

  @override
  Widget build(BuildContext context) {
    Widget card(double width, String label, String value, Color color) => Container(
      width: width,
      height: 76,
      padding: const EdgeInsets.fromLTRB(10, 8, 10, 8),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(8), border: Border.all(color: line)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(color: muted, fontSize: 11.5, fontWeight: FontWeight.w600)),
          const Spacer(),
          Text(value, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17, color: color)),
        ],
      ),
    );
    return LayoutBuilder(
      builder: (context, c) {
        // Three cards a row, filling the width.
        final w = (c.maxWidth - 16) / 3;
        return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        card(w, 'Riders', '${count(t['active'])} / ${count(t['riders'])}', ink),
        card(w, 'Assigned', count(t['deliveriesAssigned']), ink),
        card(w, 'Out for delivery', count(t['outForDelivery']), info),
        card(w, 'Delivered', count(t['delivered']), good),
        card(w, 'Failed', count(t['failed']), bad),
        card(w, 'Picked up', count(t['pickedUp']), ink),
        card(w, 'COD collected', taka(t['collected']), ink),
        card(w, 'Cash held now', taka(t['holdingNow']), warn),
      ],
        );
      },
    );
  }
}

/// One row per rider (busiest first), scrolling sideways; the rider column stays readable.
class _Table extends StatelessWidget {
  const _Table({required this.items, required this.totals, required this.showHub});
  final List<Map<String, dynamic>> items;
  final Map<String, dynamic> totals;
  final bool showHub;

  @override
  Widget build(BuildContext context) {
    num v(Map r, String group, String key) => toNum((r[group] as Map?)?[key]);
    final rows = [...items]..sort((a, b) {
      num work(Map r) => v(r, 'deliveries', 'assigned') + v(r, 'deliveries', 'outForDelivery') + v(r, 'deliveries', 'delivered') + v(r, 'deliveries', 'failed') + v(r, 'pickups', 'pickedUp');
      return work(b).compareTo(work(a));
    });
    String rate(num delivered, num failed) => delivered + failed == 0 ? '—' : '${(delivered * 100 / (delivered + failed)).round()}%';
    Widget n(num x, [Color? color]) => Text(x == 0 ? '0' : count(x), style: TextStyle(fontWeight: x == 0 ? FontWeight.w400 : FontWeight.w700, color: x == 0 ? const Color(0xFFA89A8C) : color));
    const head = TextStyle(fontWeight: FontWeight.w700, color: muted, fontSize: 12);
    return Container(
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(8), border: Border.all(color: line)),
      clipBehavior: Clip.antiAlias,
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: DataTable(
          headingRowHeight: 40,
          dataRowMinHeight: 48,
          dataRowMaxHeight: 60,
          horizontalMargin: 12,
          columnSpacing: 18,
          headingRowColor: const WidgetStatePropertyAll(Color(0xFFFAF7F3)),
          headingTextStyle: head,
          columns: const [
            DataColumn(label: Text('Rider')),
            DataColumn(label: Text('Assigned'), numeric: true),
            DataColumn(label: Text('Out for\ndelivery'), numeric: true),
            DataColumn(label: Text('Delivered'), numeric: true),
            DataColumn(label: Text('Failed'), numeric: true),
            DataColumn(label: Text('Success'), numeric: true),
            DataColumn(label: Text('Picked up'), numeric: true),
            DataColumn(label: Text('COD\ncollected'), numeric: true),
            DataColumn(label: Text('Cash held\nnow'), numeric: true),
          ],
          rows: [
            for (final r in rows)
              DataRow(
                cells: [
                  DataCell(
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 150),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('${(r['rider'] as Map?)?['name'] ?? '—'}', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
                          Text(
                            [(r['rider'] as Map?)?['code'], if (showHub) ((r['rider'] as Map?)?['hub'] as Map?)?['name']].where((x) => x != null).join(' · '),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(color: muted, fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                    onTap: () {
                      final phone = '${(r['rider'] as Map?)?['phone'] ?? ''}';
                      if (phone.isNotEmpty) snack(context, '${(r['rider'] as Map?)?['name']} · ${phoneText(phone)}');
                    },
                  ),
                  DataCell(n(v(r, 'deliveries', 'assigned'))),
                  DataCell(n(v(r, 'deliveries', 'outForDelivery'), info)),
                  DataCell(n(v(r, 'deliveries', 'delivered'), good)),
                  DataCell(n(v(r, 'deliveries', 'failed'), bad)),
                  DataCell(Text(rate(v(r, 'deliveries', 'delivered'), v(r, 'deliveries', 'failed')))),
                  DataCell(n(v(r, 'pickups', 'pickedUp'))),
                  DataCell(Text(v(r, 'cash', 'collected') == 0 ? '—' : taka(v(r, 'cash', 'collected')))),
                  DataCell(Text(v(r, 'cash', 'holdingNow') == 0 ? '—' : taka(v(r, 'cash', 'holdingNow')), style: TextStyle(color: v(r, 'cash', 'holdingNow') > 0 ? warn : null, fontWeight: FontWeight.w600))),
                ],
              ),
            DataRow(
              color: const WidgetStatePropertyAll(Color(0xFFFAF7F3)),
              cells: [
                const DataCell(Text('Total', style: TextStyle(fontWeight: FontWeight.w800))),
                DataCell(Text(count(totals['deliveriesAssigned']), style: const TextStyle(fontWeight: FontWeight.w800))),
                DataCell(Text(count(totals['outForDelivery']), style: const TextStyle(fontWeight: FontWeight.w800))),
                DataCell(Text(count(totals['delivered']), style: const TextStyle(fontWeight: FontWeight.w800))),
                DataCell(Text(count(totals['failed']), style: const TextStyle(fontWeight: FontWeight.w800))),
                DataCell(Text(rate(toNum(totals['delivered']), toNum(totals['failed'])), style: const TextStyle(fontWeight: FontWeight.w800))),
                DataCell(Text(count(totals['pickedUp']), style: const TextStyle(fontWeight: FontWeight.w800))),
                DataCell(Text(taka(totals['collected']), style: const TextStyle(fontWeight: FontWeight.w800))),
                DataCell(Text(taka(totals['holdingNow']), style: const TextStyle(fontWeight: FontWeight.w800))),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
