import 'dart:convert';

import 'package:df_core/df_core.dart';
import 'package:flutter/material.dart';

import 'home.dart';
import 'scan.dart' show failureReasons, loadReasons;
import 'signature_pad.dart';

/// Rider Operation: the rider app's steps (pickup from merchant, receive from hub, start deliveries, deliver, could not
/// deliver, returned to merchant), each done for the rider the scanned parcel is assigned to: no rider is chosen. The
/// server (/hub-desk/rider-op/parcels/:id/…, a franchise's /franchise/rider-op/parcels/:id/…) finds the parcel's pickup
/// rider, delivery rider or return run's rider and refuses a parcel without one; then the rider app's own rules, the
/// rider's pay and cash. The staff member is recorded as the one who entered each step.
Future<void> openRiderOperation(BuildContext context) async {
  await Navigator.of(context).push(MaterialPageRoute(builder: (_) => const RiderOperationPage()));
  opsChanged.value++;
}

/// "R-2103 · Name" from an answer's rider ({ id, code, name }).
String riderOf(dynamic answer) {
  final r = answer is Map ? answer['rider'] : null;
  return r is Map ? '${r['code']} · ${r['name']}' : 'the rider';
}

/// Statuses a delivery can be completed from (the rider app's list).
const _deliverable = {'ASSIGNED', 'OUT_FOR_DELIVERY', 'RETRY_SCHEDULED', 'EXCEPTION'};

class RiderOperationPage extends StatelessWidget {
  const RiderOperationPage({super.key, this.base = '/hub-desk/rider-op'});

  /// The hub desk (operations staff), or /franchise/rider-op (a franchise's own riders).
  final String base;

  String _at(String code) => '$base/parcels/${Uri.encodeComponent(code)}';

  /// One step for a parcel: the rider it was done for, or the API's own message when it is refused.
  Future<ScanFeedback> _post(String code, String path, Map<String, dynamic> body, String Function(String rider) done) async {
    try {
      final r = await Api.post('${_at(code)}$path', body);
      return ScanFeedback(true, done(riderOf(r)));
    } on ApiError catch (e) {
      return ScanFeedback(false, e.message);
    } catch (e) {
      return ScanFeedback(false, errorText(e));
    }
  }

  Future<void> _session(BuildContext context, {required String title, required String hint, required String doneWord, required Future<ScanFeedback> Function(String code) action}) async {
    final s = ValueNotifier('');
    var n = 0;
    await scanBarcode(
      context,
      title: title,
      hint: hint,
      continuous: true,
      status: s,
      onCode: (code, _) async {
        final r = await action(normalizeScan(code));
        if (r.ok) s.value = '${++n} $doneWord';
        return r;
      },
    );
    opsChanged.value++;
  }

  Future<void> _pickup(BuildContext context) => _session(
    context,
    title: 'Pickup from merchant',
    hint: 'Scan each parcel the merchant hands over. It is collected by its pickup rider.',
    doneWord: 'collected',
    action: (code) => _post(code, '/pickup', {'outcome': 'COLLECTED'}, (rider) => '$code collected · $rider'),
  );

  /// Receive from hub (optional): whose delivery or return each parcel is. Nothing changes.
  Future<void> _receive(BuildContext context) => _session(
    context,
    title: 'Receive from hub',
    hint: 'Scan each parcel the hub gives a rider: whose delivery or return it is.',
    doneWord: 'checked',
    action: (code) async {
      try {
        final a = ((await Api.get(_at(code))) as Map).cast<String, dynamic>();
        final rider = riderOf(a);
        if (a['step'] == 'pickup') return ScanFeedback(false, '$code is still a pickup of $rider, not at the hub yet.');
        if (a['step'] == 'return') return ScanFeedback(true, '$code is on $rider\'s return run');
        final p = (a['parcel'] as Map?) ?? {};
        return ScanFeedback(true, '$code is $rider\'s delivery: ${(p['recipient'] as Map?)?['name'] ?? ''}'.trim());
      } on ApiError catch (e) {
        return ScanFeedback(false, e.message);
      } catch (e) {
        return ScanFeedback(false, errorText(e));
      }
    },
  );

  Future<void> _start(BuildContext context) => _session(
    context,
    title: 'Start deliveries',
    hint: 'Scan each parcel as it is loaded. It goes out with its delivery rider; the recipient gets the delivery code by SMS.',
    doneWord: 'out for delivery',
    action: (code) => _post(code, '/start-delivery', {}, (rider) => '$code out for delivery with $rider'),
  );

  /// Deliver: each scan opens that parcel's delivery screen (cash and proof) for its delivery rider; then the camera comes back.
  Future<void> _deliver(BuildContext context) async {
    while (true) {
      if (!context.mounted) return;
      final code = await scanBarcode(context, title: 'Deliver', hint: 'Scan the parcel at the door.');
      if (code == null || !context.mounted) return;
      final id = normalizeScan(code);
      Map<String, dynamic> a;
      try {
        a = ((await Api.get(_at(id), {'step': 'delivery'})) as Map).cast<String, dynamic>();
      } catch (e) {
        Beep.error();
        if (context.mounted) snack(context, e is ApiError ? e.message : errorText(e));
        continue;
      }
      if (!context.mounted) return;
      final parcel = ((a['parcel'] as Map?) ?? {}).cast<String, dynamic>();
      if (!_deliverable.contains('${parcel['status']}')) {
        Beep.error();
        snack(context, '$id is ${parcel['statusLabel'] ?? parcel['status']}: nothing to deliver.');
        continue;
      }
      final done = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => OpsDeliverPage(parcel: parcel, base: base, riderLabel: riderOf(a))));
      opsChanged.value++;
      if (done != true) return;
    }
  }

  Future<void> _failed(BuildContext context) async {
    final choice = await showModalBottomSheet<(String, String, String)>(context: context, isScrollControlled: true, showDragHandle: true, builder: (_) => const _FailSheet());
    if (choice == null || !context.mounted) return;
    final (reason, next, note) = choice;
    final what = next == 'RETRY' ? 'try again' : 'return to sender';
    await _session(
      context,
      title: 'Could not deliver',
      hint: 'Scan each parcel: $reason ($what).',
      doneWord: 'saved',
      action: (code) => _post(code, '/delivery', {'outcome': 'FAILED', 'reason': reason, 'nextAction': next, if (note.isNotEmpty) 'note': note}, (rider) => '$code saved: $reason ($what) · $rider'),
    );
  }

  Future<void> _returned(BuildContext context) async {
    final name = TextEditingController();
    final go = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Who is taking the parcels back?'),
        content: TextField(controller: name, decoration: const InputDecoration(labelText: 'Name (optional)')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(context, true), child: const Text('Start scanning')),
        ],
      ),
    );
    if (go != true || !context.mounted) return;
    await _session(
      context,
      title: 'Returned to merchant',
      hint: 'Scan each parcel the merchant takes back. It counts for the rider of its return run.',
      doneWord: 'returned',
      action: (code) async {
        try {
          final r = (await Api.post('${_at(code)}/return', {if (name.text.trim().isNotEmpty) 'receivedBy': name.text.trim()})) as Map?;
          final merchant = r?['merchant'];
          return ScanFeedback(true, '$code returned${merchant != null ? ' to $merchant' : ''} · ${riderOf(r)}${r?['runCompleted'] == true ? ' · ${r?['run'] ?? 'the run'} complete' : ''}');
        } on ApiError catch (e) {
          return ScanFeedback(false, e.message);
        } catch (e) {
          return ScanFeedback(false, errorText(e));
        }
      },
    );
  }

  Widget _task(BuildContext context, IconData icon, Color color, String title, String text, Future<void> Function(BuildContext) onTap) => Panel(
    padding: EdgeInsets.zero,
    child: ListTile(
      leading: Icon(icon, color: color),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
      subtitle: Text(text),
      trailing: const Icon(Icons.qr_code_scanner, color: Color(0xFFA89A8C)),
      onTap: () => onTap(context),
    ),
  );

  Widget _group(String title) => Padding(
    padding: const EdgeInsets.fromLTRB(2, 14, 2, 6),
    child: Text(title.toUpperCase(), style: const TextStyle(fontWeight: FontWeight.w800, color: brand, fontSize: 12.5, letterSpacing: .6)),
  );

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Rider operation', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17))),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
        children: [
          const Text('Scan a parcel: the step is done for the rider it is assigned to, as in the rider app. A parcel with no rider assigned is refused. You are recorded as the one who entered it.', style: TextStyle(color: muted)),
          _group('First mile'),
          _task(context, Icons.storefront_outlined, warn, 'Pickup from merchant', 'Scan each parcel the merchant hands over.', _pickup),
          _group('Last mile'),
          _task(context, Icons.fact_check_outlined, good, 'Receive from hub (optional)', 'See whose delivery or return each parcel is.', _receive),
          _task(context, Icons.local_shipping_outlined, brand, 'Start deliveries', 'Scan each parcel as it is loaded. The recipient gets the delivery code.', _start),
          _task(context, Icons.check_circle_outline, good, 'Deliver', 'Scan the parcel, then the cash and the proof.', _deliver),
          _task(context, Icons.report_gmailerrorred_outlined, bad, 'Could not deliver', 'Choose the reason and what happens next, then scan.', _failed),
          _task(context, Icons.undo, brand, 'Returned to merchant', 'Scan each parcel the merchant takes back.', _returned),
        ],
      ),
    );
  }
}

/// Could not deliver: the reason, try again or return to sender, and a note (as the rider app).
class _FailSheet extends StatefulWidget {
  const _FailSheet();
  @override
  State<_FailSheet> createState() => _FailSheetState();
}

class _FailSheetState extends State<_FailSheet> {
  String? _reason;
  String _next = 'RETRY';
  final _note = TextEditingController();
  String? _error;

  @override
  void initState() {
    super.initState();
    loadReasons().then((_) => mounted ? setState(() {}) : null);
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(16, 0, 16, 16 + MediaQuery.of(context).viewInsets.bottom),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('Why could they not be delivered?', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
              RadioGroup<String>(
                groupValue: _reason,
                onChanged: (v) => setState(() => _reason = v),
                child: Column(children: [for (final r in failureReasons) RadioListTile<String>(dense: true, value: r, title: Text(r))]),
              ),
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'RETRY', label: Text('Try again'), icon: Icon(Icons.replay)),
                  ButtonSegment(value: 'RETURN', label: Text('Return to sender'), icon: Icon(Icons.assignment_return_outlined)),
                ],
                selected: {_next},
                onSelectionChanged: (s) => setState(() => _next = s.first),
              ),
              const SizedBox(height: 10),
              TextField(controller: _note, maxLength: 500, decoration: const InputDecoration(labelText: 'Note', counterText: '')),
              if (_error != null) ErrorBox(_error!),
              const SizedBox(height: 10),
              FilledButton.icon(
                onPressed: () {
                  if (_reason == null) return setState(() => _error = 'Choose why it could not be delivered.');
                  if (_reason == 'Other' && _note.text.trim().isEmpty) return setState(() => _error = 'Write what happened.');
                  Navigator.pop(context, (_reason!, _next, _note.text.trim()));
                },
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                icon: const Icon(Icons.qr_code_scanner),
                label: const Text('Start scanning'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Deliver (Rider Operation): as the rider app's Deliver screen: who received it, the cash, the proof (code, signature
/// or photo, as allowed for the parcel), a note.
class OpsDeliverPage extends StatefulWidget {
  const OpsDeliverPage({super.key, required this.parcel, required this.base, required this.riderLabel});
  final Map<String, dynamic> parcel;
  final String base;
  final String riderLabel;
  @override
  State<OpsDeliverPage> createState() => _OpsDeliverPageState();
}

class _OpsDeliverPageState extends State<OpsDeliverPage> {
  final _form = GlobalKey<FormState>();
  final _pad = GlobalKey<SignaturePadState>();
  late final _receivedBy = TextEditingController(text: '${(widget.parcel['recipient'] as Map?)?['name'] ?? ''}');
  final _otp = TextEditingController();
  late final _cash = TextEditingController(text: _cod > 0 ? _plain(_cod) : '0');
  final _note = TextEditingController();
  late final bool _proofRequired = widget.parcel['proofRequired'] != false;
  late final List<String> _methods = [
    ...((widget.parcel['proofMethods'] as List?) ?? const ['OTP', 'SIGNATURE', 'PHOTO']).map((m) => '$m'),
    if (!_proofRequired) 'NONE',
  ];
  late String _method = _proofRequired ? _methods.first : 'NONE';
  List<String> _relations = const ['Self'];
  String _relation = 'Self';
  bool _partial = false;
  bool _cashConfirmed = false;
  String? _photo;
  bool _busy = false;
  String? _error;

  num get _cod => toNum(widget.parcel['codAmount']);
  String get _id => '${widget.parcel['trackingId']}';
  static String _plain(num n) => n == n.roundToDouble() ? '${n.round()}' : '$n';
  bool get _started => widget.parcel['deliveryCodeSent'] == true || '${widget.parcel['status']}' == 'OUT_FOR_DELIVERY';

  @override
  void initState() {
    super.initState();
    Api.get('/delivery/receiver-relations')
        .then((r) {
          final list = (((r as Map)['relations'] as List?) ?? []).map((e) => '$e').toList();
          if (list.isNotEmpty && mounted) setState(() => _relations = list);
        })
        .catchError((_) {});
  }

  Future<void> _takePhoto() async {
    final photo = await pickPhotoDataUrl(context);
    if (photo != null && mounted) setState(() => _photo = photo);
  }

  Future<void> _resend() async {
    try {
      await Api.post('${widget.base}/parcels/${Uri.encodeComponent(_id)}/resend-code', {});
      if (mounted) snack(context, 'A new code was sent to the recipient.');
    } catch (e) {
      if (mounted) snack(context, errorText(e));
    }
  }

  Future<void> _submit() async {
    setState(() => _error = null);
    if (!_form.currentState!.validate()) return;
    Map<String, dynamic>? proof;
    if (_method == 'NONE') {
      proof = null;
    } else if (_method == 'OTP') {
      proof = {'method': 'OTP', 'otp': _otp.text.trim()};
    } else if (_method == 'SIGNATURE') {
      final png = await _pad.currentState?.toDataUrl();
      if (png == null) return setState(() => _error = 'Ask the recipient to sign in the box.');
      proof = {'method': 'SIGNATURE', 'image': png};
    } else {
      if (_photo == null) return setState(() => _error = 'Take a photo of the signed invoice.');
      proof = {'method': 'PHOTO', 'image': _photo};
    }
    final collected = _partial ? toNum(_cash.text.trim()) : _cod;
    if (_cod > 0 && !_partial && !_cashConfirmed) return setState(() => _error = 'Confirm that ${widget.riderLabel} collected ${taka(_cod)}.');
    setState(() => _busy = true);
    try {
      await Api.post('${widget.base}/parcels/${Uri.encodeComponent(_id)}/delivery', {
        'outcome': 'DELIVERED',
        'receivedBy': _receivedBy.text.trim(),
        'receiverRelation': _relation,
        'proof': ?proof,
        'codCollected': collected,
        if (_partial) 'partial': true,
        if (_note.text.trim().isNotEmpty) 'note': _note.text.trim(),
        'capture': {'capturedAt': DateTime.now().toUtc().toIso8601String()},
      });
      Beep.ok();
      if (!mounted) return;
      snack(context, '$_id delivered.');
      Navigator.of(context).pop(true);
    } on ApiError catch (e) {
      Beep.error();
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final merchantOrder = widget.parcel['merchant'] != null;
    return Scaffold(
      appBar: AppBar(title: Text('Deliver $_id', style: const TextStyle(fontWeight: FontWeight.w800))),
      body: Form(
        key: _form,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Text('For ${widget.riderLabel}', style: const TextStyle(color: muted)),
            const SizedBox(height: 8),
            Panel(
              title: 'Received by',
              child: Column(
                children: [
                  TextFormField(
                    controller: _receivedBy,
                    decoration: const InputDecoration(labelText: 'Name'),
                    validator: (v) => (v?.trim().isEmpty ?? true) ? 'Who received it?' : null,
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [for (final r in _relations) ChoiceChip(label: Text(r), selected: _relation == r, onSelected: (_) => setState(() => _relation = r))],
                  ),
                ],
              ),
            ),
            if (_cod > 0)
              Panel(
                title: 'Cash',
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (!_partial)
                      CheckboxListTile(
                        contentPadding: EdgeInsets.zero,
                        value: _cashConfirmed,
                        onChanged: (v) => setState(() => _cashConfirmed = v ?? false),
                        title: Text('${widget.riderLabel} collected ${taka(_cod)}', style: const TextStyle(fontWeight: FontWeight.w800, color: good, fontSize: 16)),
                      ),
                    if (merchantOrder)
                      SwitchListTile(
                        contentPadding: EdgeInsets.zero,
                        value: _partial,
                        onChanged: (v) => setState(() => _partial = v),
                        title: const Text('Partial delivery'),
                        subtitle: const Text('The recipient kept only part of the order; the rest goes back to the merchant.'),
                      ),
                    if (_partial)
                      TextFormField(
                        controller: _cash,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        decoration: InputDecoration(labelText: 'Cash collected (৳0 to ${taka(_cod)})', prefixText: '৳ '),
                        validator: (v) {
                          final n = num.tryParse(v?.trim() ?? '');
                          if (n == null || n < 0 || n > _cod) return 'Enter an amount from ৳0 to ${taka(_cod)}';
                          return null;
                        },
                      ),
                  ],
                ),
              ),
            Panel(
              title: 'Proof',
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  if (_methods.length > 1)
                    Wrap(
                      spacing: 8,
                      children: [
                        for (final m in _methods)
                          ChoiceChip(
                            label: Text(m == 'OTP' ? "Recipient's code" : (m == 'SIGNATURE' ? 'Signature' : (m == 'NONE' ? 'No proof' : 'Photo'))),
                            selected: _method == m,
                            onSelected: (_) => setState(() {
                              _method = m;
                              _error = null;
                            }),
                          ),
                      ],
                    ),
                  const SizedBox(height: 10),
                  if (_method == 'NONE') const Text('This parcel was booked without proof required: the delivery can be completed without it.', style: TextStyle(color: muted)),
                  if (_method == 'OTP') ...[
                    if (!_started) const Text('Start the delivery first: the code is sent to the recipient then.', style: TextStyle(color: warn)),
                    TextFormField(
                      controller: _otp,
                      keyboardType: TextInputType.number,
                      maxLength: 6,
                      decoration: const InputDecoration(labelText: 'Code from the recipient\'s SMS', counterText: ''),
                      validator: (v) => _method == 'OTP' && !RegExp(r'^\d{4,6}$').hasMatch(v?.trim() ?? '') ? 'Enter the recipient\'s code' : null,
                    ),
                    if (widget.parcel['devDeliveryCode'] != null) Text('Test code: ${widget.parcel['devDeliveryCode']}', style: const TextStyle(color: muted, fontSize: 12)),
                    Align(alignment: Alignment.centerLeft, child: TextButton(onPressed: _started ? _resend : null, child: const Text('Send the code again'))),
                  ],
                  if (_method == 'SIGNATURE') ...[
                    Container(
                      height: 180,
                      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(10), border: Border.all(color: const Color(0xFFD9CFC4))),
                      child: ClipRRect(borderRadius: BorderRadius.circular(10), child: SignaturePad(key: _pad)),
                    ),
                    Row(
                      children: [
                        const Expanded(child: Text('The recipient signs in the box.', style: TextStyle(color: muted, fontSize: 12.5))),
                        TextButton(onPressed: () => _pad.currentState?.clear(), child: const Text('Clear')),
                      ],
                    ),
                  ],
                  if (_method == 'PHOTO') ...[
                    if (_photo != null)
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: Image.memory(base64Decode(_photo!.substring(_photo!.indexOf(',') + 1)), height: 200, fit: BoxFit.cover),
                      ),
                    OutlinedButton.icon(onPressed: _takePhoto, icon: const Icon(Icons.photo_camera_outlined), label: Text(_photo == null ? 'Take a photo of the signed invoice' : 'Take it again')),
                  ],
                ],
              ),
            ),
            TextFormField(controller: _note, maxLength: 500, decoration: const InputDecoration(labelText: 'Note (optional)', counterText: '')),
            if (_error != null) ...[const SizedBox(height: 12), ErrorBox(_error!)],
            const SizedBox(height: 16),
            BusyButton(label: 'Confirm delivery', busy: _busy, onPressed: _submit, icon: Icons.check),
          ],
        ),
      ),
    );
  }
}
