import 'dart:async';
import 'dart:convert';

import 'package:df_core/df_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'home.dart';

/// Order list filters: the statuses each one covers.
const orderFilters = <String, (String, String?)>{
  'all': ('All', null),
  'pending': ('Waiting for pickup', 'PENDING_CONFIRMATION,PICKUP_ASSIGNED,PICKUP_CONFIRMED'),
  'transit': ('In transit', 'PICKED_UP,AT_HUB,ASSIGNED,IN_TRANSIT,OUT_FOR_DELIVERY,READY_FOR_COLLECTION'),
  'delivered': ('Delivered', 'DELIVERED'),
  'issue': ('Needs attention', 'EXCEPTION,RETRY_SCHEDULED'),
  'returns': ('Returns', 'RETURN_SCHEDULED,RETURNED'),
  'cancelled': ('Cancelled', 'PICKUP_CANCELLED'),
};

const _periods = {'any': 'Any time', 'today': 'Today', '7d': 'Last 7 days', '30d': 'Last 30 days', 'month': 'This month'};

/// "Scan a parcel": reads the label's barcode and opens that order (a parcel of another merchant, or an
/// unknown code, is refused under the camera so the next label can be scanned).
Future<void> scanToOpenOrder(BuildContext context) async {
  final code = await scanBarcode(
    context,
    title: 'Scan a parcel',
    hint: 'Point the camera at the barcode on the parcel label.',
    onCode: (code, _) async {
      try {
        await Api.get('/parcels/${Uri.encodeComponent(code)}');
        return ScanFeedback(true, code);
      } on ApiError catch (e) {
        return ScanFeedback(false, e.status == 404 || e.status == 403 ? '$code is not one of your parcels.' : e.message);
      }
    },
  );
  if (code == null || !context.mounted) return;
  Navigator.of(context).push(MaterialPageRoute(builder: (_) => OrderDetailPage(trackingId: code)));
}

/// Orders: search (tracking ID, phone, name), status and date filters, more as you scroll.
class OrdersPage extends StatefulWidget {
  const OrdersPage({super.key});
  @override
  State<OrdersPage> createState() => OrdersPageState();
}

class OrdersPageState extends State<OrdersPage> {
  final _search = TextEditingController();
  final _scroll = ScrollController();
  Timer? _debounce;
  String _filter = 'all';
  String _period = 'any';
  final List<Map<String, dynamic>> _items = [];
  String? _cursor;
  bool _loading = false;
  bool _done = false;
  String? _error;
  int _seq = 0;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 400) _more();
    });
    ordersChanged.addListener(_reload);
    _reload();
  }

  @override
  void dispose() {
    ordersChanged.removeListener(_reload);
    _debounce?.cancel();
    _scroll.dispose();
    super.dispose();
  }

  void setFilter(String filter) {
    if (_filter == filter) return;
    setState(() => _filter = filter);
    _reload();
  }

  (DateTime?, DateTime?) _range() {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    switch (_period) {
      case 'today':
        return (today, null);
      case '7d':
        return (today.subtract(const Duration(days: 6)), null);
      case '30d':
        return (today.subtract(const Duration(days: 29)), null);
      case 'month':
        return (DateTime(now.year, now.month), null);
      default:
        return (null, null);
    }
  }

  Future<void> _reload() async {
    _items.clear();
    _cursor = null;
    _done = false;
    _error = null;
    _loading = false;
    await _more();
  }

  Future<void> _more() async {
    if (_loading || _done) return;
    final seq = ++_seq;
    setState(() => _loading = true);
    final (from, to) = _range();
    try {
      final r = await Api.get('/parcels', {
        'limit': 30,
        'cursor': _cursor,
        'q': _search.text.trim(),
        'status': orderFilters[_filter]!.$2,
        'from': from?.toUtc().toIso8601String(),
        'to': to?.toUtc().toIso8601String(),
      });
      if (seq != _seq || !mounted) return;
      setState(() {
        _items.addAll(((r['items'] as List?) ?? []).cast<Map<String, dynamic>>());
        _cursor = r['nextCursor'] as String?;
        _done = _cursor == null;
        _loading = false;
      });
    } catch (e) {
      if (seq != _seq || !mounted) return;
      setState(() {
        _error = errorText(e);
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          color: Colors.white,
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 8),
          child: Column(
            children: [
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _search,
                      textInputAction: TextInputAction.search,
                      decoration: InputDecoration(
                        isDense: true,
                        prefixIcon: const Icon(Icons.search),
                        hintText: 'Tracking ID, phone or name',
                        suffixIcon: _search.text.isEmpty
                            ? null
                            : IconButton(
                                icon: const Icon(Icons.close),
                                onPressed: () {
                                  _search.clear();
                                  _reload();
                                },
                              ),
                      ),
                      onChanged: (_) {
                        setState(() {});
                        _debounce?.cancel();
                        _debounce = Timer(const Duration(milliseconds: 450), _reload);
                      },
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    tooltip: 'Scan a parcel',
                    style: IconButton.styleFrom(
                      minimumSize: const Size(46, 46),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                    onPressed: () => scanToOpenOrder(context),
                    icon: const Icon(Icons.qr_code_scanner),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              SizedBox(
                height: 36,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: [
                    ActionChip(
                      avatar: const Icon(Icons.calendar_today_outlined, size: 16),
                      label: Text(_periods[_period]!),
                      onPressed: () async {
                        final v = await pickFromList(context, title: 'Booked', items: _periods.keys.toList(), selected: _period, labelOf: (k) => _periods[k]!);
                        if (v != null && v != _period) {
                          setState(() => _period = v);
                          _reload();
                        }
                      },
                    ),
                    const SizedBox(width: 8),
                    for (final e in orderFilters.entries) ...[ChoiceChip(label: Text(e.value.$1), selected: _filter == e.key, onSelected: (_) => setFilter(e.key)), const SizedBox(width: 6)],
                  ],
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: RefreshIndicator(
            onRefresh: _reload,
            child: ListView.builder(
              controller: _scroll,
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 96),
              itemCount: _items.length + 1,
              itemBuilder: (context, i) {
                if (i < _items.length) return OrderCard(parcel: _items[i]);
                if (_error != null) return ErrorView(message: _error!, onRetry: _more);
                if (_loading) {
                  return const Padding(
                    padding: EdgeInsets.all(24),
                    child: Center(child: CircularProgressIndicator()),
                  );
                }
                if (_items.isEmpty) return const EmptyView(icon: Icons.inventory_2_outlined, text: 'No orders here yet.');
                return const SizedBox(height: 8);
              },
            ),
          ),
        ),
      ],
    );
  }
}

class OrderCard extends StatelessWidget {
  const OrderCard({super.key, required this.parcel});
  final Map<String, dynamic> parcel;

  @override
  Widget build(BuildContext context) {
    final p = parcel;
    final r = (p['recipient'] as Map?) ?? {};
    final d = (p['delivery'] as Map?) ?? {};
    final cod = toNum(p['codAmount']);
    final places = [d['area'], d['zone'], d['district']].where((x) => x != null && '$x'.isNotEmpty).join(' · ');
    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 10),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: line),
      ),
      color: Colors.white,
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => OrderDetailPage(trackingId: '${p['trackingId']}'))),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      '${p['trackingId']}',
                      style: const TextStyle(fontWeight: FontWeight.w800, color: ink),
                    ),
                  ),
                  StatusChip(p['status'] as String?, label: p['statusLabel'] as String?),
                ],
              ),
              const SizedBox(height: 8),
              Text('${r['name'] ?? '—'} · ${phoneText(r['phone'])}', style: const TextStyle(fontWeight: FontWeight.w600)),
              const SizedBox(height: 2),
              Text(
                '${d['street'] ?? ''}',
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: muted),
              ),
              if (places.isNotEmpty) Text(places, style: const TextStyle(color: muted, fontSize: 12)),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      [dateTimeText(p['createdAt']), if (p['merchantOrderRef'] != null) 'Ref ${p['merchantOrderRef']}'].join('  ·  '),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12, color: muted),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text.rich(
                    TextSpan(
                      children: [
                        if (cod > 0)
                          TextSpan(
                            text: 'COD ${taka(cod)}   ',
                            style: const TextStyle(fontWeight: FontWeight.w700, color: good, fontSize: 13.5),
                          ),
                        TextSpan(
                          text: 'Charge ${taka((p['charges'] as Map?)?['total'])}',
                          style: const TextStyle(fontSize: 12.5, color: muted),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// One order: status, recipient, parcel, charges and COD, proof of delivery, the tracking timeline; cancel while pending.
class OrderDetailPage extends StatefulWidget {
  const OrderDetailPage({super.key, required this.trackingId});
  final String trackingId;
  @override
  State<OrderDetailPage> createState() => _OrderDetailPageState();
}

class _OrderDetailPageState extends State<OrderDetailPage> {
  final _loader = GlobalKey<LoaderState<Map<String, dynamic>>>();
  bool _busy = false;

  Future<void> _cancel() async {
    final reason = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Cancel this order?'),
        content: TextField(
          controller: reason,
          maxLength: 300,
          decoration: const InputDecoration(labelText: 'Reason (optional)'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Keep it')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: bad),
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Cancel order'),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    setState(() => _busy = true);
    try {
      await Api.post('/parcels/${Uri.encodeComponent(widget.trackingId)}/cancel', {if (reason.text.trim().isNotEmpty) 'reason': reason.text.trim()});
      ordersChanged.value++;
      if (!mounted) return;
      snack(context, 'Order cancelled.');
      _loader.currentState?.reload();
    } catch (e) {
      if (mounted) snack(context, errorText(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.trackingId, style: const TextStyle(fontWeight: FontWeight.w800)),
      ),
      body: Loader<Map<String, dynamic>>(
        key: _loader,
        load: () async => await Api.get('/parcels/${Uri.encodeComponent(widget.trackingId)}') as Map<String, dynamic>,
        builder: (context, p, reload) {
          final r = (p['recipient'] as Map?) ?? {};
          final d = (p['delivery'] as Map?) ?? {};
          final charges = (p['charges'] as Map?) ?? {};
          final cod = p['cod'] as Map?;
          final svc = (p['service'] as Map?) ?? {};
          final info = p['returnInfo'] as Map?;
          final collect = p['collect'] as Map?;
          final status = '${p['status']}';
          final doc = p['type'] == 'DOCUMENT';
          final failed = toNum(p['failedAttempts']).toInt();
          final showFailed = failed > 0 && status != 'DELIVERED' && status != 'PICKUP_CANCELLED';
          final last = p['lastFailedAttempt'] as Map?;
          String kv(Object? v) => v == null ? '' : '$v';
          List<Widget> rows(List<(String, String)> list) => [for (final x in list.where((x) => x.$2.isNotEmpty && x.$2 != 'null')) KeyValue(x.$1, x.$2)];
          final lines = ((charges['lines'] as List?) ?? []).cast<Map>().map((l) => (kv(l['label']), toNum(l['amount']))).toList();
          if (lines.isNotEmpty && toNum(charges['reattempt']) != 0 && !lines.any((l) => RegExp(r're-?attempt', caseSensitive: false).hasMatch(l.$1))) lines.add(('Re-attempt', toNum(charges['reattempt'])));
          final priceLines = lines.isNotEmpty
              ? lines
              : [
                  ('Base charge', toNum(charges['base'])),
                  ('Weight', toNum(charges['weight'])),
                  ('Service', toNum(charges['service'])),
                  ('COD fee', toNum(charges['codFee'])),
                  ('Re-attempt', toNum(charges['reattempt'])),
                  ('Discount', -toNum(charges['discount']).abs()),
                ].where((l) => l.$2 != 0).toList();
          final firstMile = kv(svc['firstMileLabel']).isNotEmpty ? kv(svc['firstMileLabel']) : (p['intake'] == 'DROP_OFF' ? 'Drop at hub' : 'Rider pickup');
          final proofMethod = const {'PHOTO': 'Scan POD photo', 'OTP': 'OTP', 'SIGNATURE': 'Signature'};
          final returnStage = info?['receivedAt'] != null
              ? 'Received by you'
              : status == 'RETURNED'
              ? 'Returned · confirm you received it'
              : status == 'RETURN_SCHEDULED'
              ? (info?['onReturnRun'] == true ? 'On a return run' : 'Return scheduled')
              : 'Return requested';
          final live = p['liveDelivery'] as Map?;
          return RefreshIndicator(
            onRefresh: reload,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 32),
              children: [
                // The header: tracking ID, status and the flags (as the web panel's details).
                Panel(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: SelectableText('${p['trackingId']}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                          ),
                          IconButton(
                            tooltip: 'Copy tracking ID',
                            icon: const Icon(Icons.copy, size: 20),
                            onPressed: () {
                              Clipboard.setData(ClipboardData(text: '${p['trackingId']}'));
                              snack(context, 'Tracking ID copied.');
                            },
                          ),
                        ],
                      ),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          StatusChip(p['status'] as String?, label: p['statusLabel'] as String?),
                          if (p['incomplete'] == true) const StatusChip('EXCEPTION', label: 'Needs info'),
                          if (showFailed) StatusChip('EXCEPTION', label: 'Failed ×$failed'),
                        ],
                      ),
                    ],
                  ),
                ),
                if (p['incomplete'] == true)
                  _Callout(
                    color: warn,
                    text: "Needs info: missing ${((p['missingLabels'] as List?) ?? []).join(', ')}. It won't go out for delivery until the recipient's name, phone, address and destination are filled in.",
                  ),
                if (showFailed)
                  _Callout(
                    color: bad,
                    text:
                        'Delivery failed ×$failed${p['returnedAfterFailure'] == true ? ', back at ${(p['currentHub'] as Map?)?['name'] ?? 'the hub'}' : status == 'RETRY_SCHEDULED' ? ', another attempt is scheduled' : ''}'
                        '${last?['reason'] != null ? ' · Last reason: ${last!['reason']}${last['at'] != null ? ' (${dateTimeText(last['at'])})' : ''}' : ''}',
                  ),
                if (live != null && status == 'OUT_FOR_DELIVERY') _LiveRider(live),
                Panel(title: 'Tracking', child: ParcelTracking(p)),
                Panel(
                  title: 'Recipient',
                  child: Column(
                    children: rows([
                      ('Name', kv(r['name']).isEmpty ? 'Not set yet' : kv(r['name'])),
                      ('Phone', r['phone'] == null ? 'Not set yet' : phoneText(r['phone'])),
                      ('Deliver to', kv(d['label']).isNotEmpty ? kv(d['label']) : [d['street'], d['area'], d['zone'], d['district']].where((x) => x != null && '$x'.isNotEmpty).join(', ')),
                      ('Relationship', kv(p['receiverRelation'])),
                      ('Instructions', kv(p['instructions'])),
                    ]),
                  ),
                ),
                Panel(
                  title: 'Shipment',
                  child: Column(
                    children: rows([
                      ('Order ref', kv(p['merchantOrderRef'])),
                      (doc ? 'Document' : 'Product', kv(p['product'] ?? p['contents'])),
                      ('Type', doc ? 'Document' : 'Parcel'),
                      ('Weight', !doc && p['weightKg'] != null ? '${p['weightKg']} kg' : ''),
                      ('Packaging', kv(p['packaging'])),
                      ('Delivery type', kv(p['deliveryType'] ?? svc['speedLabel'] ?? p['serviceLevelLabel'])),
                      ('Priority', kv(p['priority'])),
                      ('First mile', p['intake'] == 'DROP_OFF' && p['dropOffHub'] != null ? '$firstMile · ${(p['dropOffHub'] as Map)['name']}' : firstMile),
                      ('Last mile', kv(svc['lastMileLabel']).isNotEmpty ? kv(svc['lastMileLabel']) : (collect != null ? 'Hub Pickup' : 'Home delivery')),
                      ('Open box', p['openBox'] == true ? 'Allowed' : ''),
                      ('Delivery proof', p['proofRequired'] == false ? 'Not required' : p['proofMethod'] != null ? 'Required · ${proofMethod[p['proofMethod']] ?? p['proofMethod']} only' : 'Required'),
                      if (!doc) ('COD', toNum(p['codAmount']) > 0 ? '${taka(p['codAmount'])}${cod != null ? ' · ${cod['state'] == 'SETTLED' ? 'paid to you' : 'collected'}' : ''}' : 'No cash to collect'),
                      ('Product value', toNum(p['declaredValue']) > 0 ? taka(p['declaredValue']) : ''),
                      ('Pickup window', kv((p['pickupWindow'] as Map?)?['label'])),
                      ('Current hub', kv((p['currentHub'] as Map?)?['name'])),
                      ('Booked', dateTimeText(p['createdAt'])),
                      (p['deliveredAt'] != null ? 'Delivered' : 'Estimated delivery', p['deliveredAt'] != null ? dateTimeText(p['deliveredAt']) : (p['estimatedDeliveryAt'] != null ? dateTimeText(p['estimatedDeliveryAt']) : '')),
                      ('Cancellation reason', kv(p['cancelReason'])),
                    ]),
                  ),
                ),
                if (p['chargesOff'] != true)
                  Panel(
                    title: 'Price',
                    child: Column(
                      children: [
                        for (final l in priceLines) KeyValue(l.$1, taka(l.$2)),
                        const Divider(),
                        KeyValue('Total', taka(charges['total']), bold: true),
                      ],
                    ),
                  ),
                if (collect != null)
                  Panel(
                    title: 'Hub Pickup',
                    child: Column(
                      children: rows([
                        ('Collect at', kv((collect['hub'] as Map?)?['name']).isNotEmpty ? kv((collect['hub'] as Map?)?['name']) : "The hub serving the recipient's zone"),
                        ('Address', kv((collect['hub'] as Map?)?['address'])),
                        ('Ready since', collect['readyAt'] != null ? dateTimeText(collect['readyAt']) : ''),
                        ('Collect by', collect['dueAt'] != null ? dateText(collect['dueAt']) : ''),
                        ('Status', status == 'READY_FOR_COLLECTION' ? 'Waiting for the recipient' : status == 'DELIVERED' ? 'Collected' : ''),
                      ]),
                    ),
                  ),
                if (info != null || status == 'RETURN_SCHEDULED' || status == 'RETURNED')
                  Panel(
                    title: 'Return',
                    child: Column(
                      children: rows([
                        ('Status', returnStage),
                        ('Reason', kv(info?['reason'])),
                        ('Requested', info?['requestedAt'] != null ? dateTimeText(info!['requestedAt']) : ''),
                        ('Return charge', info?['charge'] != null && p['chargesOff'] != true ? taka(info!['charge']) : ''),
                        ('Received', info?['receivedAt'] != null ? dateTimeText(info!['receivedAt']) : ''),
                      ]),
                    ),
                  ),
                _ProofPanel(p),
                OutlinedButton.icon(
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => NewTicketPage(relatedRef: '${p['trackingId']}', subject: 'Help with ${p['trackingId']}'),
                    ),
                  ),
                  style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                  icon: const Icon(Icons.support_agent),
                  label: const Text('Get help with this order'),
                ),
                const SizedBox(height: 10),
                if (p['canCancel'] == true)
                  OutlinedButton.icon(
                    onPressed: _busy ? null : _cancel,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: bad,
                      side: const BorderSide(color: bad),
                      minimumSize: const Size.fromHeight(48),
                    ),
                    icon: const Icon(Icons.cancel_outlined),
                    label: Text(doc ? 'Cancel request' : 'Cancel order'),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }
}

/// A coloured note under the header (needs info, failed delivery).
class _Callout extends StatelessWidget {
  const _Callout({required this.color, required this.text});
  final Color color;
  final String text;

  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(bottom: 12),
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(color: color.withValues(alpha: .08), borderRadius: BorderRadius.circular(8), border: Border.all(color: color.withValues(alpha: .25))),
    child: Text(text, style: TextStyle(color: color, fontWeight: FontWeight.w600)),
  );
}

/// Out for delivery: the rider, how fresh the location is, the map, and the rider's phone on the delivery day.
class _LiveRider extends StatelessWidget {
  const _LiveRider(this.live);
  final Map live;

  @override
  Widget build(BuildContext context) {
    final name = '${(live['rider'] as Map?)?['name'] ?? 'The rider'}';
    final loc = live['location'] as Map?;
    final mins = loc == null ? 0 : (toNum(loc['ageSeconds']) / 60).floor();
    final state = live['locationStatus'];
    final text = state == null
        ? '$name is out for delivery'
        : loc != null
        ? '$name · updated ${mins < 1 ? 'just now' : '$mins min ago'}'
        : state == 'STALE'
        ? '$name · location not updated for over ${live['staleAfterMinutes'] ?? 15} minutes'
        : state == 'OFF_SHIFT'
        ? '$name · not sharing a location right now'
        : "$name · waiting for the rider's location";
    final phone = (live['rider'] as Map?)?['phone'];
    return Panel(
      title: 'Live rider location',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(text, style: const TextStyle(fontWeight: FontWeight.w700)),
          if (phone != null) Text('Rider phone (today): ${phoneText(phone)}', style: const TextStyle(color: muted)),
          if (loc != null)
            TextButton.icon(
              onPressed: () => openDirections(context, lat: toNum(loc['lat']).toDouble(), lng: toNum(loc['lng']).toDouble()),
              icon: const Icon(Icons.map_outlined),
              label: const Text('Open map'),
            ),
        ],
      ),
    );
  }
}

/// Proof of delivery: GET /parcels/:id/proof (what the merchant may see: no rider, no rider note) with its photo or signature.
class _ProofPanel extends StatefulWidget {
  const _ProofPanel(this.p);
  final Map<String, dynamic> p;
  @override
  State<_ProofPanel> createState() => _ProofPanelState();
}

class _ProofPanelState extends State<_ProofPanel> {
  Future<({String? at, Map? location, Uint8List? image})>? _full;

  @override
  void initState() {
    super.initState();
    if (widget.p['proof'] != null) _full = _load();
  }

  Future<({String? at, Map? location, Uint8List? image})> _load() async {
    final proof = (await Api.get('/parcels/${Uri.encodeComponent('${widget.p['trackingId']}')}/proof') as Map);
    Uint8List? image;
    final url = '${(proof['image'] as Map?)?['url'] ?? ''}';
    if (url.isNotEmpty) {
      try {
        final file = await Api.get(url.replaceFirst(RegExp(r'^/api/v1'), '')) as Map;
        final data = '${file['dataUrl'] ?? ''}';
        if (data.startsWith('data:image/')) image = base64Decode(data.substring(data.indexOf(',') + 1));
      } catch (_) {}
    }
    return (at: proof['capturedAt'] as String?, location: proof['location'] as Map?, image: image);
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.p;
    final proof = p['proof'] as Map?;
    if (proof == null) {
      return p['status'] == 'DELIVERED' ? const Panel(title: 'Proof of delivery', child: Text('No proof of delivery recorded.', style: TextStyle(color: muted))) : const SizedBox.shrink();
    }
    const methods = {'OTP': 'OTP', 'SIGNATURE': 'Signature', 'PHOTO': 'Photo', 'COLLECTION_CODE': 'Collection code'};
    return FutureBuilder(
      future: _full,
      builder: (context, snap) {
        final f = snap.data;
        return Panel(
          title: 'Proof of delivery',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              KeyValue('Method', methods['${proof['method']}'] ?? humanize('${proof['method']}')),
              KeyValue('Received by', '${proof['receivedBy'] ?? (p['recipient'] as Map?)?['name'] ?? '—'}'),
              KeyValue('Recorded', dateTimeText(f?.at ?? proof['recordedAt'])),
              if (f?.location case final l?)
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton.icon(
                    onPressed: () => openDirections(context, lat: toNum(l['lat']).toDouble(), lng: toNum(l['lng']).toDouble()),
                    icon: const Icon(Icons.place_outlined),
                    label: const Text('Where it was delivered'),
                  ),
                ),
              if (f?.image case final img?)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: ClipRRect(borderRadius: BorderRadius.circular(8), child: Image.memory(img, height: 220, fit: BoxFit.contain)),
                ),
            ],
          ),
        );
      },
    );
  }
}
