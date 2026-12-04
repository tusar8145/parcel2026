import 'package:flutter/material.dart';

import 'api.dart';
import 'widgets.dart';

final _internalPill = Container(
  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
  decoration: BoxDecoration(color: muted.withValues(alpha: .1), borderRadius: BorderRadius.circular(20)),
  child: const Text('internal', style: TextStyle(color: muted, fontSize: 12, fontWeight: FontWeight.w700)),
);

/// A parcel's tracking as on the web panels' details: the steps across the journey with their times, then the
/// latest update and the rest behind "View more" (Operations app search, merchant app order details).
class ParcelTracking extends StatefulWidget {
  const ParcelTracking(this.p, {super.key, this.staff = false});
  final Map<String, dynamic> p;

  /// Staff (Operations): internal events too, marked, with who did them. Merchants: public events only.
  final bool staff;
  @override
  State<ParcelTracking> createState() => _ParcelTrackingState();
}

class _ParcelTrackingState extends State<ParcelTracking> {
  bool _open = false;

  @override
  Widget build(BuildContext context) {
    final p = widget.p;
    final status = '${p['status']}';
    final events = ((p['events'] as List?) ?? []).cast<Map<String, dynamic>>().where((e) => widget.staff || e['internal'] != true).toList()..sort((a, b) => '${a['at']}'.compareTo('${b['at']}'));
    final end = status == 'RETURNED' || status == 'RETURN_SCHEDULED'
        ? (label: status == 'RETURNED' ? 'Returned' : 'Returning', statuses: ['RETURN_SCHEDULED', 'RETURNED'], color: warn)
        : status == 'PICKUP_CANCELLED'
        ? (label: 'Cancelled', statuses: ['PICKUP_CANCELLED'], color: bad)
        : (label: 'Delivered', statuses: ['DELIVERED'], color: good);
    final steps = [
      (label: 'Booked', statuses: ['PENDING_CONFIRMATION', 'PICKUP_ASSIGNED', 'PICKUP_CONFIRMED'], color: brand),
      (label: 'Picked up / at hub', statuses: ['PICKED_UP', 'AT_HUB'], color: brand),
      (label: 'In transit', statuses: ['IN_TRANSIT'], color: brand),
      (label: 'Out for delivery', statuses: ['ASSIGNED', 'OUT_FOR_DELIVERY', 'RETRY_SCHEDULED', 'READY_FOR_COLLECTION'], color: brand),
      end,
    ];
    final at = [for (final s in steps) events.where((e) => s.statuses.contains(e['status'])).firstOrNull];
    var lastDone = -1;
    for (var i = 0; i < at.length; i++) {
      // A step is done when it happened (or a later one did); the current status counts too.
      if (at[i] != null || steps[i].statuses.contains(status)) lastDone = i;
    }
    final history = events.reversed.toList();

    Widget row(Map<String, dynamic> e, {bool latest = false}) => Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(padding: const EdgeInsets.only(top: 4), child: Icon(Icons.circle, size: 10, color: latest ? brand : const Color(0xFFD9CFC4))),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(child: Text('${e['title'] ?? humanize('${e['status']}')}', style: const TextStyle(fontWeight: FontWeight.w700))),
                    if (e['internal'] == true) Padding(padding: const EdgeInsets.only(left: 6), child: _internalPill),
                  ],
                ),
                if (e['location'] != null || e['description'] != null)
                  Text([e['location'], e['description']].where((x) => x != null && '$x'.isNotEmpty).join(' · '), style: const TextStyle(color: muted, fontSize: 13)),
                Text([dateTimeText(e['at']), if (widget.staff && e['actor'] != null && '${e['actor']}'.isNotEmpty) '${e['actor']}'].join(' · '), style: const TextStyle(color: Color(0xFFA89A8C), fontSize: 12)),
              ],
            ),
          ),
        ],
      ),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < steps.length; i++)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 11,
                  backgroundColor: i <= lastDone ? (i == steps.length - 1 && at[i] != null ? steps[i].color : brand) : const Color(0xFFF3EDE6),
                  child: Text(i <= lastDone ? '✓' : '${i + 1}', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: i <= lastDone ? Colors.white : muted)),
                ),
                const SizedBox(width: 10),
                Expanded(child: Text(steps[i].label, style: TextStyle(fontWeight: i == lastDone ? FontWeight.w800 : FontWeight.w600, color: i <= lastDone ? ink : muted))),
                Text(at[i] != null ? dateTimeText(at[i]!['at']) : (i < lastDone ? '—' : ''), style: const TextStyle(color: muted, fontSize: 12)),
              ],
            ),
          ),
        const Divider(height: 18),
        if (history.isEmpty) const Text('No tracking events yet.', style: TextStyle(color: muted)),
        if (history.isNotEmpty) row(history.first, latest: true),
        if (_open) for (final e in history.skip(1)) row(e),
        if (history.length > 1)
          Center(
            child: TextButton.icon(
              onPressed: () => setState(() => _open = !_open),
              icon: Icon(_open ? Icons.expand_less : Icons.expand_more),
              label: Text(_open ? 'View less' : 'View more (${history.length - 1})'),
            ),
          ),
      ],
    );
  }
}
