/* ============================================================
 * ScreenHold —— 屏幕常亮与计时器
 * 依赖：config.js、core.js
 * ============================================================ */
(function () {
    'use strict';

    const SH = window.ScreenHold || {};
    const K = SH.keys || {};
    const { $, $$, store, setText, toast } = SH;

    /* ============================================================
     * 屏幕常亮：Wake Lock API
     * ============================================================ */
    let wakeEnabled = store.get(K.wake, '1') === '1';
    let wakeLock = null;

    function setWakeState(kind, text) {
        const badge = $('wakeBadge');
        if (badge) {
            badge.className = 'badge' + (kind === 'active' ? ' on' : kind === 'warn' ? ' warn' : '');
            badge.innerHTML = '<i class="badge-dot"></i>' + (kind === 'active' ? '唤醒锁生效中' : kind === 'warn' ? '唤醒锁不可用' : '唤醒已关闭');
        }
        setText('wakeState', text);
    }
    async function acquireWake() {
        if (!wakeEnabled) { setWakeState('off', '保持唤醒已关闭，屏幕可能自动熄灭。'); return; }
        if (!('wakeLock' in navigator)) {
            setWakeState('warn', '当前浏览器不支持屏幕唤醒锁，请保持页面在前台并关闭系统自动锁屏。');
            return;
        }
        try {
            wakeLock = await navigator.wakeLock.request('screen');
            setWakeState('active', '屏幕将保持点亮，切换标签页返回后会自动重新申请。');
            wakeLock.addEventListener('release', function () {
                if (wakeEnabled) setWakeState('warn', '唤醒锁已释放，正在等待重新申请…');
            }, { once: true });
        } catch (err) {
            setWakeState('warn', '唤醒锁被浏览器拒绝（' + (err && err.name ? err.name : '未知错误') + '），可点击「保持唤醒」重试或手动保持屏幕点亮。');
        }
    }
    function releaseWake() {
        if (wakeLock) { try { wakeLock.release(); } catch (e) {} wakeLock = null; }
        setWakeState('off', '保持唤醒已关闭，屏幕可能自动熄灭。');
    }
    function initWake() {
        const toggle = $('wakeToggle');
        if (toggle) {
            toggle.checked = wakeEnabled;
            toggle.addEventListener('change', function () {
                wakeEnabled = this.checked;
                store.set(K.wake, wakeEnabled ? '1' : '0');
                if (wakeEnabled) acquireWake(); else releaseWake();
            });
        }
        setText('wakeState', wakeEnabled ? '正在申请唤醒锁…' : '保持唤醒已关闭，屏幕可能自动熄灭。');
        if (wakeEnabled) acquireWake(); else setWakeState('off', '保持唤醒已关闭，屏幕可能自动熄灭。');
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible' && wakeEnabled) acquireWake();
        });
    }

    /* ============================================================
     * 计时：正计时 / 倒计时
     * ============================================================ */
    let timerMode = store.get(K.timerMode, 'up');
    if (timerMode !== 'up' && timerMode !== 'down') timerMode = 'up';
    let running = true;
    let elapsed = 0;
    let startedAt = Date.now();
    let countdownMs = 5 * 60 * 1000;
    let remaining = countdownMs;
    let finished = false;

    function fmt(ms) {
        const total = Math.max(0, Math.floor(ms / 1000));
        const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
        return [h, m, s].map(n => String(n).padStart(2, '0')).join(':');
    }
    function elapsedNow() { return running ? elapsed + (Date.now() - startedAt) : elapsed; }
    function commit() {
        const now = Date.now();
        if (timerMode === 'up') elapsed += now - startedAt;
        else remaining = Math.max(0, remaining - (now - startedAt));
        startedAt = now;
    }
    function flashTitle() {
        const original = document.title;
        let i = 0;
        const id = setInterval(function () {
            document.title = i % 2 ? original : '倒计时结束 · ScreenHold';
            if (++i >= 8) { clearInterval(id); document.title = original; }
        }, 600);
    }
    function renderTimer() {
        const value = timerMode === 'up'
            ? elapsedNow()
            : (running ? Math.max(0, remaining - (Date.now() - startedAt)) : remaining);
        const display = $('timerDisplay');
        if (display) {
            display.textContent = fmt(value);
            display.classList.toggle('done', timerMode === 'down' && finished);
        }
        setText('timerCaption', timerMode === 'up'
            ? (running ? '正在计时' : '已暂停')
            : (finished ? '倒计时结束' : running ? '倒计时进行中' : '已暂停'));
        setText('timerState', '已计时 ' + fmt(elapsedNow()));
        const btn = $('toggleTimerBtn');
        if (btn) btn.textContent = running ? '暂停' : (timerMode === 'down' && remaining <= 0 ? '重新开始' : '开始');
        if (timerMode === 'down' && running && value <= 0 && !finished) {
            running = false;
            remaining = 0;
            finished = true;
            if (display) display.classList.add('done');
            setText('timerCaption', '倒计时结束');
            toast('倒计时结束');
            flashTitle();
            if (btn) btn.textContent = '重新开始';
        }
    }
    function setTimerMode(next) {
        timerMode = next === 'down' ? 'down' : 'up';
        store.set(K.timerMode, timerMode);
        $$('[data-mode]').forEach(b => {
            const active = b.getAttribute('data-mode') === timerMode;
            b.classList.toggle('active', active);
            b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        $('countdownSetup') && $('countdownSetup').classList.toggle('hidden', timerMode !== 'down');
        if (timerMode === 'down' && remaining <= 0) remaining = countdownMs;
        renderTimer();
    }
    function setCountdown(minutes, seconds, autoStart) {
        const m = Math.min(999, Math.max(0, parseInt(minutes, 10) || 0));
        const s = Math.min(59, Math.max(0, parseInt(seconds, 10) || 0));
        countdownMs = (m * 60 + s) * 1000;
        if (countdownMs <= 0) { toast('请设置大于 0 的时长'); return; }
        if (running) commit();
        running = !!autoStart;
        finished = false;
        elapsed = 0;
        remaining = countdownMs;
        startedAt = Date.now();
        renderTimer();
    }
    function initTimer() {
        setTimerMode(timerMode);
        const toggle = $('toggleTimerBtn');
        if (toggle) toggle.addEventListener('click', function () {
            if (timerMode === 'down' && remaining <= 0 && finished) {
                remaining = countdownMs;
                finished = false;
            }
            if (running) commit();
            else startedAt = Date.now();
            running = !running;
            renderTimer();
        });
        $('resetTimerBtn') && $('resetTimerBtn').addEventListener('click', function () {
            if (running) commit();
            running = false;
            finished = false;
            elapsed = 0;
            remaining = countdownMs;
            startedAt = Date.now();
            renderTimer();
            toast('计时已重置');
        });
        $$('[data-mode]').forEach(b => b.addEventListener('click', () => setTimerMode(b.getAttribute('data-mode'))));
        $('setCountdownBtn') && $('setCountdownBtn').addEventListener('click', function () {
            setCountdown($('countdownMinutes').value, $('countdownSeconds').value, false);
            toast('倒计时已设定');
        });
        $$('[data-preset]').forEach(b => b.addEventListener('click', function () {
            const minutes = parseInt(this.getAttribute('data-preset'), 10);
            $('countdownMinutes').value = minutes;
            $('countdownSeconds').value = 0;
            if (timerMode !== 'down') setTimerMode('down');
            setCountdown(minutes, 0, true);
            toast('已开始 ' + minutes + ' 分钟倒计时');
        }));
        setInterval(renderTimer, 200);
    }

    window.ScreenHold = window.ScreenHold || {};
    window.ScreenHold.initControls = function () {
        initWake();
        initTimer();
    };
})();
