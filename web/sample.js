// STAND-IN for Cloudy. Nothing here is real: no code is checked, no email is
// sent, and the devices and money are invented. The page talks to Cloudy only
// through the seven functions below, so when the menu (the API contract) is
// ready, this file is the only one to replace.
//
// The names and shapes here are a proposal, not the menu.
//
// To try it:  FHKM RTWX  a device that's already set up
//             NPWX HJKT  a new device; then any email, then 482 913
//             "I lost my device": any email, then 482 913
//
// Limits on wrong tries are Cloudy's job. A limit in the browser, like this
// one, protects nothing.
(function () {
  'use strict';
  var MAX_TRIES = 5;
  var tries = { code: 0, number: 0 };
  var isNew = false;     // signed in with the new, empty account
  var signedIn = false;
  var fresh = false;     // the last thing they did was type an emailed number
  var blocked = {};      // device id -> when it was blocked

  function answer(value) {
    return new Promise(function (done) { setTimeout(function () { done(value); }, 250); });
  }
  function check(kind, right) {
    if (tries[kind] >= MAX_TRIES) return { ok: false, why: 'locked' };
    if (right) { tries[kind] = 0; return { ok: true }; }
    tries[kind] += 1;
    return { ok: false, why: tries[kind] >= MAX_TRIES ? 'locked' : 'wrong' };
  }
  function hoursAgo(n) { return new Date(Date.now() - n * 3600000).toISOString(); }
  function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); }

  // kind: computer, android, tv, storage_box or ios_view_only.
  // centsPerHour is an estimate for a device that's working hard. Cloudy prices
  // each job by the power it uses, how long it runs and the member's margin.
  function devices() {
    var list = isNew ? [
      { id: 'd9', name: 'Your new device', kind: 'computer', state: 'ready', earnedCents: 0, centsPerHour: 3, hoursWorked: 0 }
    ] : [
      { id: 'd1', name: 'Living room computer', kind: 'computer', state: 'working', startedAt: hoursAgo(4), earnedCents: 920, centsPerHour: 4, hoursWorked: 230 },
      { id: 'd2', name: 'Old laptop', kind: 'computer', state: 'ready', earnedCents: 190, centsPerHour: 2, hoursWorked: 59 },
      { id: 'd3', name: 'Garage computer', kind: 'computer', state: 'off', offSince: daysAgo(3), earnedCents: 325, centsPerHour: 3, hoursWorked: 108.3 }
    ];
    list.forEach(function (d) { if (blocked[d.id]) { d.state = 'blocked'; d.blockedSince = blocked[d.id]; } });
    return list;
  }

  window.cloudy = {
    // The code from the device. newDevice: no member owns this device yet.
    signIn: function (code) {
      isNew = code === 'NPWXHJKT';
      var result = check('code', isNew || code === 'FHKMRTWX');
      if (result.ok) { result.newDevice = isNew; signedIn = !isNew; fresh = false; }
      return answer(result);
    },
    // Emails a 6-digit number. why: 'new' (a new device), 'lost' or 'found'.
    // Answers the same whether or not the email has an account, so nobody can
    // use it to find out who is a member.
    sendNumber: function (email, why) {
      if (why !== 'new' && !signedIn) isNew = false;
      return answer({ ok: true });
    },
    // The number proves the email is theirs. For a new device, the member now
    // owns it. For a lost one, it signs them in.
    checkNumber: function (number) {
      var result = check('number', number === '482913');
      if (result.ok) signedIn = fresh = true;
      return answer(result);
    },
    signOut: function () { signedIn = fresh = false; return answer({ ok: true }); },
    // Both need a number typed just before (why: 'needNumber' if not). Blocking
    // also signs out every browser that signed in with that device's codes, and
    // Cloudy refuses the device's check-ins, job requests and new codes until
    // it's unblocked.
    block: function (id) {
      if (!fresh) return answer({ ok: false, why: 'needNumber' });
      blocked[id] = new Date().toISOString();
      return answer({ ok: true });
    },
    unblock: function (id) {
      if (!fresh) return answer({ ok: false, why: 'needNumber' });
      delete blocked[id];
      return answer({ ok: true, device: devices().filter(function (d) { return d.id === id; })[0] });
    },
    // Money is in cents. earnedCents and hoursWorked are for this month.
    myDevices: function () {
      if (isNew) return answer({ ok: true, earnedCents: 0, onItsWayCents: 0, jobs: [], devices: devices() });
      return answer({ ok: true, earnedCents: 1435, onItsWayCents: 16, devices: devices(),
        jobs: [
          { kind: 'program', hours: 6, device: 'Living room computer', finishedAt: daysAgo(0), paidCents: 24 },
          { kind: 'print', pages: 24, device: 'Old laptop', finishedAt: daysAgo(1), paidCents: 72 },
          { kind: 'program', hours: 9, device: 'Living room computer', finishedAt: daysAgo(1), paidCents: 36 },
          { kind: 'program', hours: 2, device: 'Garage computer', finishedAt: daysAgo(3), paidCents: 6 }
        ]
      });
    }
  };
})();
