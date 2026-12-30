// The page: shows one step at a time and turns Cloudy's answers into plain
// words. It keeps no key and stores nothing in the browser. Names and other
// text from Cloudy are always added as text, never as HTML.
(function () {
  'use strict';
  var cloudy = window.cloudy;
  function $(id) { return document.getElementById(id); }

  var OFFLINE = ['We couldn’t reach Cloudy.', 'Check your internet, then try again.'];
  var HELP = {
    code: {
      start: ['', '8 letters. A code works once.'],
      short: ['That’s not the whole code.', 'It has 8 letters.'],
      kind: ['Only letters here.', 'Your device shows a code with 8 letters.'],
      wrong: ['That code didn’t work.', 'Check the letters, or get a new code from your device.'],
      locked: ['Too many wrong codes.', 'Wait 15 minutes, then load this page again and use a new code.'],
      offline: OFFLINE
    },
    email: {
      start: ['', 'We’ll send it a number to check it’s yours.'],
      lost: ['', 'Use the email you added when you set up your device.'],
      again: ['That took a while.', 'For your safety, we need to check it’s you again.'],
      short: ['That email isn’t complete.', 'It should look like name@example.com.'],
      offline: OFFLINE
    },
    number: {
      start: ['It works for 10 minutes.', 'No email? Check your spam folder.'],
      lost: ['It works for 10 minutes.', 'No email? Check your spam folder, then the spelling of your email.'],
      short: ['That’s not the whole number.', 'It has 6 digits.'],
      kind: ['Only numbers here.', 'Type the 6-digit number from the email, not the code from your device.'],
      wrong: ['That number didn’t work.', 'Check the email, or get a new one.'],
      locked: ['Too many wrong numbers.', 'Wait 15 minutes, then load this page again.'],
      sent: ['We sent a new number.', 'The old one no longer works.'],
      offline: OFFLINE
    }
  };
  var PROBLEMS = { short: true, kind: true, wrong: true, locked: true };

  function show(name, quiet) {
    var views = document.querySelectorAll('.view');
    for (var i = 0; i < views.length; i++) views[i].hidden = views[i].id !== 'view-' + name;
    var view = $('view-' + name);
    var h1 = view.querySelector('h1:not([hidden])');
    document.title = (view.getAttribute('data-title') || h1.textContent) + ' – Cloudy';
    $('sign-out').hidden = name !== 'devices';
    if (quiet) return;
    window.scrollTo(0, 0);
    h1.focus({ preventScroll: true }); // so screen readers read the new step
  }

  function help(field, key) {
    var words = HELP[field][key] || OFFLINE, box = $(field + '-help');
    box.textContent = '';
    if (words[0]) {
      var first = document.createElement(key === 'start' || key === 'lost' ? 'span' : 'strong');
      first.textContent = words[0];
      box.appendChild(first);
      box.appendChild(document.createTextNode(' '));
    }
    var second = document.createElement('span');
    second.textContent = words[1];
    box.appendChild(second);

    var locked = key === 'locked';
    $(field).setAttribute('aria-invalid', PROBLEMS[key] ? 'true' : 'false');
    $(field).disabled = locked;
    $(field + '-form').querySelector('.go').hidden = locked;
    if (field === 'number') document.querySelector('.also').hidden = locked;
  }

  // Why the member is typing an email: 'new' (a new device), 'lost' (a lost
  // one) or 'found' (one to unblock). Shows only the words for that reason.
  var reason = 'new', signedIn = false;
  function because(why) {
    reason = why;
    var parts = document.querySelectorAll('[data-for]');
    for (var i = 0; i < parts.length; i++) parts[i].hidden = parts[i].getAttribute('data-for').split(' ').indexOf(why) < 0;
    $('have-code').hidden = why === 'new' || signedIn;
    each('#view-email .to-devices, #view-number .to-devices', function (b) { b.hidden = why === 'new' || !signedIn; });
  }
  function each(selector, f) { Array.prototype.forEach.call(document.querySelectorAll(selector), f); }
  function setText(selector, text) { each(selector, function (n) { n.textContent = text; }); }
  function askEmail(why, key) {
    because(why);
    help('email', key || (why === 'new' ? 'start' : 'lost'));
    show('email');
  }

  // Runs one request at a time, and turns a lost connection into a message.
  var busy = false;
  function ask(button, request, then, offline) {
    if (busy) return;
    busy = true;
    button.setAttribute('aria-disabled', 'true');
    function finish() { busy = false; button.removeAttribute('aria-disabled'); }
    request().then(
      function (result) { finish(); then(result); },
      function () { finish(); offline(); }
    );
  }

  // Keeps typed codes tidy ("fhkmrtwx" -> "FHKM RTWX") without moving the
  // cursor when someone edits the middle. If they type the wrong kind of
  // character, it says so, or the box would seem broken.
  function tidy(input, clean, half, field, wrongKind) {
    input.addEventListener('input', function () {
      var kind = wrongKind.test(input.value) && clean(input.value).length < half * 2;
      if (input.selectionStart === input.value.length) {
        var c = clean(input.value);
        input.value = c.length > half ? c.slice(0, half) + ' ' + c.slice(half) : c;
      }
      help(field, kind ? 'kind' : idle(field));
    });
  }
  function letters(s) { return s.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8); }
  function idle(field) { return reason === 'new' || field === 'code' ? 'start' : 'lost'; }
  function digits(s) { return s.replace(/[^0-9]/g, '').slice(0, 6); }
  tidy($('code'), letters, 4, 'code', /[0-9]/);
  tidy($('number'), digits, 3, 'number', /[a-z]/i);
  $('email').addEventListener('input', function () { help('email', idle('email')); });

  function problem(field, key) { help(field, key); if (key !== 'locked') $(field).focus(); }
  function submit(field, ready, request, then) {
    $(field + '-form').addEventListener('submit', function (e) {
      e.preventDefault();
      if ($(field).disabled) return;
      if (!ready()) { problem(field, 'short'); return; }
      ask(this.querySelector('.go'), request, function (r) {
        if (r.ok) then(r); else problem(field, r.why);
      }, function () { problem(field, 'offline'); });
    });
  }

  submit('code',
    function () { return letters($('code').value).length === 8; },
    function () { return cloudy.signIn(letters($('code').value)); },
    function (r) {
      if (r.newDevice) askEmail('new'); else { signedIn = true; done(false); }
    });

  function email() { return $('email').value.trim(); }
  submit('email',
    function () { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email()); },
    function () { return cloudy.sendNumber(email(), reason); },
    function () {
      setText('.sent-to', email());
      $('number').value = '';
      help('number', idle('number'));
      show('number');
    });

  submit('number',
    function () { return digits($('number').value).length === 6; },
    function () { return cloudy.checkNumber(digits($('number').value)); },
    function () {
      signedIn = true;
      if (reason === 'new') done(true);
      else if (reason === 'found') unblock($('number-form').querySelector('.go'));
      else pickOne($('number-form').querySelector('.go'));
    });

  $('new-number').addEventListener('click', function () {
    ask(this, function () { return cloudy.sendNumber(email(), reason); },
      function (r) { $('number').value = ''; problem('number', r.ok ? 'sent' : 'offline'); },
      function () { problem('number', 'offline'); });
  });
  $('change-email').addEventListener('click', function () { askEmail(reason); });

  function rain() { return document.importNode($('rain').content, true); }

  function done(added) {
    $('done-title').textContent = added ? 'This device is yours' : 'You’re signed in';
    $('done-lead').textContent = added
      ? 'Leave it on. When a job comes in, what it earns goes to you.'
      : 'See what your devices are doing and what they’ve earned.';
    $('done-name').textContent = added ? 'Your device' : 'Welcome back';
    $('done-state').textContent = added ? 'Ready for a job' : '';
    $('done-rain').textContent = '';
    setText('.trouble', '');
    if (!added) $('done-rain').appendChild(rain()); // rain means working; a new device is only ready
    $('view-done').setAttribute('data-title', added ? 'This device is yours' : 'You’re signed in');
    show('done');
  }

  // --- Blocking a lost device ---
  // Cloudy blocks and unblocks only right after an emailed number. A sign-in
  // made with a code isn't enough: whoever has a stolen device can get a code,
  // and could use it to block the member's other devices.
  var its = null, mine = []; // the device in question, and all of the member's devices
  function about(device) {
    its = device;
    setText('.its-name', device.name);
    setText('.its-state', stateWords(device));
    setText('.trouble', '');
    each('#confirm-cloud, #back-cloud', function (c) { c.classList.toggle('empty', device.state === 'off'); });
  }
  function trouble() { setText('.trouble', OFFLINE.join(' ')); }
  function failed(r) { if (r && r.why === 'needNumber') askEmail(its.state === 'blocked' ? 'found' : 'lost', 'again'); else trouble(); }

  function pickOne(button) {
    // The number is used up by now, so a lost connection can't go back to it.
    ask(button, cloudy.myDevices, function (r) {
      if (!r.ok) { done(false); return; }
      mine = r.devices;
      if (mine.length === 1) { choose(mine[0]); return; }
      $('picks').textContent = '';
      setText('.trouble', '');
      mine.forEach(function (d) {
        var row = document.importNode($('pick').content, true).querySelector('.pick');
        fill(row, { name: d.name, state: stateWords(d) });
        row.addEventListener('click', function () { choose(d); });
        $('picks').appendChild(row);
      });
      show('pick');
    }, function () { done(false); });
  }
  function choose(device) { about(device); show(device.state === 'blocked' ? 'blocked' : 'confirm'); }

  $('block').addEventListener('click', function () {
    setText('.trouble', '');
    ask(this, function () { return cloudy.block(its.id); }, function (r) {
      if (r.ok) { its.state = 'blocked'; show('blocked'); } else failed(r);
    }, trouble);
  });
  $('dont-block').addEventListener('click', function () { if (mine.length > 1) show('pick'); else seeDevices(this); });

  function unblock(button) {
    setText('.trouble', '');
    function notYet(r) { show('blocked'); failed(r); }
    ask(button, function () { return cloudy.unblock(its.id); }, function (r) {
      if (r.ok) { about(r.device); show('back'); } else notYet(r);
    }, notYet);
  }
  $('unblock').addEventListener('click', function () { unblock(this); });

  $('lost').addEventListener('click', function () { askEmail('lost'); });
  $('lost-one').addEventListener('click', function () { askEmail('lost'); });
  $('have-code').addEventListener('click', function () { start(); });

  // --- Plain words ---
  function money(cents) { return '$' + (cents / 100).toFixed(2); }
  function count(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }
  function dayOf(iso) {
    var then = new Date(iso), a = new Date(then), b = new Date();
    a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0);
    var days = Math.round((b - a) / 86400000);
    if (days <= 0) return 'today';
    if (days === 1) return 'yesterday';
    return then.toLocaleDateString('en-US', days < 7 ? { weekday: 'long' } : { month: 'long', day: 'numeric' });
  }
  function when(iso) { var day = dayOf(iso); return day === 'today' || day === 'yesterday' ? day : 'on ' + day; }
  function workedWords(hours) {
    if (!hours) return 'No jobs yet this month';
    return (hours < 1 ? 'Less than an hour' : count(Math.floor(hours), 'hour')) + ' this month';
  }
  function stateWords(d) {
    if (d.state === 'working') return 'Working';
    if (d.state === 'ready') return 'Ready for a job';
    if (d.state === 'blocked') return 'Blocked';
    var day = dayOf(d.offSince);
    return day === 'today' ? 'Off since earlier today' : 'Off since ' + day;
  }
  function nowWords(d) {
    if (d.state === 'ready') return 'Nothing yet. The next job starts by itself.';
    if (d.state === 'off') return 'Nothing. It can’t earn while it’s off.';
    if (d.state === 'blocked') return 'Nothing. You blocked it ' + when(d.blockedSince) + '.';
    var h = Math.floor((Date.now() - new Date(d.startedAt)) / 3600000);
    return 'Running a program, ' + (h < 1 ? 'just started' : count(h, 'hour') + ' so far');
  }
  function jobWords(j) {
    return j.kind === 'print' ? 'Printed ' + count(j.pages, 'page') : 'Ran a program for ' + count(j.hours, 'hour');
  }

  function fill(node, values) {
    Object.keys(values).forEach(function (k) { node.querySelector('[data-' + k + ']').textContent = values[k]; });
  }

  function deviceNode(d) {
    var node = document.importNode($('device').content, true).querySelector('.device');
    node.classList.add(d.state);
    fill(node, {
      name: d.name, state: stateWords(d), earned: money(d.earnedCents), now: nowWords(d),
      price: 'About ' + money(d.centsPerHour) + ' an hour when it’s working hard',
      hours: workedWords(d.hoursWorked)
    });
    if (d.state === 'working') node.querySelector('.sky').appendChild(rain());
    if (d.state === 'blocked') {
      Array.prototype.forEach.call(node.querySelectorAll('[data-sells]'), function (n) { n.hidden = true; });
      node.querySelector('[data-found]').hidden = false;
      node.querySelector('[data-found] button').addEventListener('click', function () { about(d); askEmail('found'); });
    }
    if (d.state === 'off') {
      var fix = node.querySelector('[data-fix]'), button = fix.querySelector('button'), steps = fix.querySelector('ol');
      fix.hidden = false;
      button.addEventListener('click', function () {
        steps.hidden = !steps.hidden;
        button.setAttribute('aria-expanded', String(!steps.hidden));
      });
    }
    return node;
  }

  function showDevices(r) {
    var allBlocked = r.devices.every(function (d) { return d.state === 'blocked'; });
    $('earned-title').textContent = r.earnedCents
      ? 'You’ve earned ' + money(r.earnedCents) + ' this month'
      : allBlocked ? 'Nothing is earning now' : 'You’re ready to earn';
    $('earned-lead').textContent = r.onItsWayCents
      ? 'Another ' + money(r.onItsWayCents) + ' is on its way. It’s yours when the job is finished.'
      : allBlocked ? 'You blocked every device here. Unblock one you’ve found, or add a new one with its code.'
      : 'Leave your device on. The next job starts by itself.';
    $('devices').textContent = '';
    r.devices.forEach(function (d) { $('devices').appendChild(deviceNode(d)); });
    $('jobs').textContent = '';
    r.jobs.forEach(function (j) {
      var node = document.importNode($('job').content, true);
      fill(node, { what: jobWords(j), where: j.device + ', ' + dayOf(j.finishedAt), paid: money(j.paidCents) });
      $('jobs').appendChild(node);
    });
    $('no-jobs').hidden = r.jobs.length > 0;
    show('devices');
  }

  function seeDevices(button) {
    function lostTouch() {
      if (!$('view-email').hidden) help('email', 'offline');
      else if (!$('view-number').hidden) help('number', 'offline');
      else trouble();
    }
    ask(button, cloudy.myDevices, function (r) { if (r.ok) showDevices(r); else lostTouch(); }, lostTouch);
  }
  $('see-devices').addEventListener('click', function () { seeDevices(this); });
  each('.to-devices', function (b) { b.addEventListener('click', function () { seeDevices(b); }); });

  function start(quiet) {
    $('code').value = $('email').value = $('number').value = '';
    signedIn = false; its = null; mine = [];
    because('new');
    setText('.its-name, .its-state, .sent-to', '');
    $('devices').textContent = $('jobs').textContent = $('picks').textContent = ''; // leave nothing behind on a shared computer
    help('code', 'start');
    show('code', quiet);
  }
  $('sign-out').addEventListener('click', function () {
    var button = this;
    // Never look signed out when Cloudy still has the browser signed in.
    function failed() { button.textContent = 'Still signed in. Try again'; }
    ask(button, cloudy.signOut, function (r) {
      if (!r.ok) { failed(); return; }
      button.textContent = 'Sign out';
      start();
    }, failed);
  });
  start(true);
})();
