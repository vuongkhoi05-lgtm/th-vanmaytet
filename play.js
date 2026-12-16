
// =====================================================
// TẾT 2027 - HỆ THỐNG CHƠI QUA QR
// =====================================================

"use strict";

const guestDB = window.supabase.createClient(
    CONFIG.SUPABASE_URL,
    CONFIG.SUPABASE_ANON_KEY,
    {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false
        }
    }
);

// =====================================================
// 1. BIẾN HỆ THỐNG
// =====================================================

const qrToken = new URLSearchParams(
    window.location.search
).get("qr");

const sessionKey = `tet2027_session_${qrToken}`;

const deviceKey = "tet2027_guest_device";

let sessionToken = null;
let deviceToken = null;
let guestPlayer = null;
let guestResult = null;
let activeGame = null;
let activeChoice = null;
let isPlaying = false;
let isRegistering = false;
let hasPlayed = false;
let toastTimer = null;

const $ = id => document.getElementById(id);

const games = {

    wheel: {
        name: "Vòng quay may mắn",
        icon: "🎡",
        description: "Quay vòng quay để nhận tài lộc!",
        button: "🎡 QUAY NGAY"
    },

    box: {
        name: "Hộp quà bí mật",
        icon: "🎁",
        description: "Chọn một hộp quà may mắn.",
        button: "🎁 MỞ HỘP QUÀ",
        count: 24
    },

    scratch: {
        name: "Thẻ cào may mắn",
        icon: "🎫",
        description: "Chọn một trong 24 phiếu cào.",
        button: "🎫 MỞ PHIẾU CÀO",
        count: 24
    },

    dice: {
        name: "Xúc xắc tài lộc",
        icon: "🎲",
        description: "Gieo xúc xắc để thử vận may!",
        button: "🎲 GIEO XÚC XẮC"
    },

    envelope: {
        name: "Chọn bao lì xì",
        icon: "🧧",
        description: "Chọn bao lì xì bạn yêu thích.",
        button: "🧧 MỞ LÌ XÌ",
        count: 12
    },

    number: {
        name: "Con số may mắn",
        icon: "🔢",
        description: "Chọn một con số may mắn.",
        button: "🔢 MỞ KẾT QUẢ",
        count: 24
    },

    slot: {
        name: "Máy quay tài lộc",
        icon: "🎰",
        description: "Khởi động máy quay tài lộc!",
        button: "🎰 QUAY MÁY"
    },

    tree: {
        name: "Cây tài lộc",
        icon: "🌳",
        description: "Hái một bao lì xì trên cây.",
        button: "🌳 HÁI LỘC",
        count: 12
    }

};

// =====================================================
// 2. HÀM TIỆN ÍCH
// =====================================================

function formatMoney(value) {

    return Number(value || 0)
        .toLocaleString("vi-VN") + "đ";

}

function escapeHTML(value) {

    return String(value ?? "")

        .replace(/&/g, "&amp;")

        .replace(/</g, "&lt;")

        .replace(/>/g, "&gt;")

        .replace(/"/g, "&quot;")

        .replace(/'/g, "&#039;");

}

function sleep(ms) {

    return new Promise(
        resolve => setTimeout(resolve, ms)
    );

}

function validUUID(value) {

    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        .test(value || "");

}

function showScreen(screenId) {

    document.querySelectorAll(".play-screen")
        .forEach(screen => {

            screen.hidden = screen.id !== screenId;

        });

    window.scrollTo({
        top: 0,
        behavior: "auto"
    });

}

function showToast(message) {

    const toast = $("guestToast");

    toast.textContent = message;

    toast.hidden = false;

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {

        toast.hidden = true;

    }, 3500);

}

function showInvalid(message) {

    $("invalidMessage").textContent = message;

    showScreen("invalidScreen");

}

function getDeviceToken() {

    let token = localStorage.getItem(deviceKey);

    if (!validUUID(token)) {

        token = crypto.randomUUID();

        localStorage.setItem(deviceKey, token);

    }

    return token;

}

async function callRPC(name, parameters) {

    const { data, error } = await guestDB.rpc(
        name,
        parameters
    );

    if (error) {

        throw new Error(error.message);

    }

    return data;

}

// =====================================================
// 3. KHỞI ĐỘNG TRANG QR
// =====================================================

async function initializeGuestPage() {

    showScreen("loadingScreen");

    try {

        if (!validUUID(qrToken)) {

            showInvalid("Mã QR không hợp lệ.");

            return;

        }

        deviceToken = getDeviceToken();

        sessionToken = localStorage.getItem(
            sessionKey
        );

        // Khôi phục phiên chơi đã lưu

        if (validUUID(sessionToken)) {

            const restored = await restoreSession();

            if (restored) return;

        }

        // Kiểm tra mã QR

        const result = await callRPC(
            "check_qr_code",
            {
                p_qr_token: qrToken
            }
        );

        if (!result?.success) {

            showInvalid(
                result?.message ||
                "Mã QR đã bị khóa."
            );

            return;

        }

        showScreen("registerScreen");

    } catch (error) {

        console.error(error);

        showInvalid(
            "Không thể kết nối: " + error.message
        );

    }

}

// =====================================================
// 4. KHÔI PHỤC PHIÊN CHƠI
// =====================================================

async function restoreSession() {

    const result = await callRPC(
        "get_qr_player_status",
        {
            p_session_token: sessionToken
        }
    );

    if (!result?.success) {

        localStorage.removeItem(sessionKey);

        sessionToken = null;

        return false;

    }

    guestPlayer = {
        name: result.player_name
    };

    hasPlayed = Boolean(result.has_played);

    if (hasPlayed) {

        guestResult = result;

        showGuestResult(result, false);

    } else {

        showGames();

    }

    return true;

}

// =====================================================
// 5. ĐĂNG KÝ HỌ TÊN NGƯỜI CHƠI
// =====================================================

async function registerGuest(event) {

    event.preventDefault();

    if (isRegistering) return;

    const name = $("playerName").value

        .trim()

        .replace(/\s+/g, " ");

    const button = $("registerBtn");

    const message = $("registerMessage");

    if (name.length < 2 || name.length > 100) {

        message.textContent =
            "Vui lòng nhập họ và tên hợp lệ.";

        return;

    }

    isRegistering = true;

    button.disabled = true;

    button.textContent = "ĐANG ĐĂNG KÝ...";

    message.textContent = "";

    try {

        const result = await callRPC(
            "register_qr_player",
            {
                p_qr_token: qrToken,
                p_player_name: name,
                p_device_token: deviceToken
            }
        );

        if (result?.has_played) {

            hasPlayed = true;

            showLockedGames();

            return;

        }

        if (!result?.success) {

            throw new Error(
                result?.message ||
                "Không thể đăng ký."
            );

        }

        sessionToken = result.session_token;

        localStorage.setItem(
            sessionKey,
            sessionToken
        );

        guestPlayer = {

            name: result.player_name

        };

        hasPlayed = false;

        showGames();

        showToast("Đăng ký thành công!");

    } catch (error) {

        message.textContent = error.message;

    } finally {

        isRegistering = false;

        button.disabled = false;

        button.textContent =
            "🧧 BẮT ĐẦU THỬ VẬN MAY";

    }

}

// =====================================================
// 6. HIỂN THỊ DANH SÁCH TRÒ CHƠI
// =====================================================

function showGames() {

    if (hasPlayed) {

        showLockedGames();

        return;

    }

    $("welcomePlayerName").textContent =
        guestPlayer?.name || "Người chơi";

    $("remainingPlays").textContent = "1/1";

    activeGame = null;

    activeChoice = null;

    document.querySelectorAll(".game-play-btn")
        .forEach(button => {

            button.disabled = false;

        });

    showScreen("gamesScreen");

}

// =====================================================
// 7. MỞ TRÒ CHƠI
// =====================================================

function openGame(gameType) {

    if (isPlaying) return;

    if (hasPlayed) {

        showLockedGames();

        return;

    }

    if (!games[gameType]) return;

    activeGame = gameType;

    activeChoice = null;

    const game = games[gameType];

    $("activeGameIcon").textContent = game.icon;

    $("activeGameTitle").textContent = game.name;

    $("activeGameDescription").textContent =
        game.description;

    $("guestGameStatus").textContent =
        game.description;

    $("guestPlayBtn").textContent = game.button;

    $("guestPlayBtn").disabled = Boolean(game.count);

    $("backToGamesBtn").disabled = false;

    renderGameVisual(gameType);

    showScreen("gameScreen");

}

// =====================================================
// 8. HIỂN THỊ HÌNH ẢNH TỪNG TRÒ CHƠI
// =====================================================

function renderGameVisual(gameType) {

    const visual = $("guestGameVisual");

    const choices = $("guestGameChoices");

    visual.innerHTML = "";

    choices.innerHTML = "";

    switch (gameType) {

        case "wheel":

            renderWheel();

            break;

        case "box":

            renderChoices("box", 24, "🎁", "Hộp");

            break;

        case "scratch":

            renderChoices(
                "scratch",
                24,
                "🎫",
                "Phiếu"
            );

            break;

        case "dice":

           visual.innerHTML = renderGuestDice3D();

            break;

        case "envelope":

            renderChoices(
                "envelope",
                24,
                "🧧",
                "Lì xì"
            );

            break;

        case "envelope":

    renderChoices(
        "envelope",
        24,
        `<span class="lixi-mini">
            <span class="lixi-mini-seal">福</span>
            <span class="lixi-mini-flower">✿</span>
        </span>`,
        "Lì xì"
    );

    break;

        case "slot":

            visual.innerHTML = `
                <div class="guest-slot-machine">

                    <div class="slot-title">
                        TÀI LỘC 2027
                    </div>

                    <div class="slot-reels">

                        <div class="guest-reel">🧧</div>

                        <div class="guest-reel">💰</div>

                        <div class="guest-reel">🎁</div>

                    </div>

                    <div class="slot-bottom">
                        ★ ★ ★
                    </div>

                </div>
            `;

            break;

        case "tree":

            visual.innerHTML = `
                <div class="guest-tree">🌳</div>
                <h3 class="tree-title">
                    HÁI LỘC ĐẦU XUÂN
                </h3>
            `;

            renderChoices(
                "tree",
                12,
                "🧧",
                "Lộc"
            );

            break;

    }

}

// =====================================================
// 9. TẠO VÒNG QUAY 24 Ô
// =====================================================

function renderWheel() {

    const visual = $("guestGameVisual");

    const colors = [

        "#b70d28",
        "#e8b83e",
        "#850b20",
        "#f9dc79"

    ];

    const icons = [

        "🧧", "💰", "🎁", "🌸",
        "✨", "🍀", "🎊", "⭐"

    ];

    const segments = [];

    const labels = [];

    for (let i = 0; i < 24; i++) {

        const start = i * 15;

        const end = start + 15;

        segments.push(
            `${colors[i % colors.length]} ${start}deg ${end}deg`
        );

        labels.push(`
            <span
                class="wheel-label"
                style="
                    transform:
                    translate(-50%, -50%)
                    rotate(${start + 7.5}deg)
                    translateY(calc(-1 * var(--wheel-radius, 125px)));
                "
            >
                ${icons[i % icons.length]}
            </span>
        `);

    }

    visual.innerHTML = `

        <div class="guest-wheel-wrapper">

            <div class="guest-wheel-pointer">
                ▼
            </div>

            <div
                id="guestWheel"
                class="guest-wheel"
                style="
                    background:
                    conic-gradient(
                        ${segments.join(",")}
                    );
                "
            >

                ${labels.join("")}

                <div class="guest-wheel-center">
                    LỘC
                </div>

            </div>

        </div>

    `;

}

// =====================================================
// 10. TẠO CÁC Ô LỰA CHỌN
// =====================================================

function renderChoices(type, count, icon, label) {

    const choices = $("guestGameChoices");

    choices.innerHTML = `

        <div class="guest-choice-grid ${type}-choices">

            ${Array.from(
                { length: count },
                (_, index) => {

                    const number = index + 1;

                    return `

                        <button
                            type="button"
                            class="guest-choice"
                            data-choice="${number}"
                            aria-pressed="false"
                        >

                            <span class="choice-icon">
                                ${icon || number}
                            </span>

                            <span class="choice-label">
                                ${label
                                    ? label + " " +
                                      String(number)
                                        .padStart(2, "0")
                                    : "MAY MẮN"
                                }
                            </span>

                        </button>

                    `;

                }
            ).join("")}

        </div>

    `;

    choices.querySelectorAll(".guest-choice")
        .forEach(button => {

            button.addEventListener(
                "click",
                () => selectGuestChoice(button)
            );

        });

}

function selectGuestChoice(button) {

    if (isPlaying || hasPlayed) return;

    document.querySelectorAll(".guest-choice")
        .forEach(item => {

            item.classList.remove("selected");

            item.setAttribute(
                "aria-pressed",
                "false"
            );

        });

    button.classList.add("selected");

    button.setAttribute("aria-pressed", "true");

    activeChoice = button.dataset.choice;

    if (activeGame === "envelope") {

    showLixiPopup(activeChoice);

}

    $("guestPlayBtn").disabled = false;

    $("guestGameStatus").textContent =
        "Bạn đã chọn vị trí " + activeChoice;

}

// =====================================================
// 11. XÁC NHẬN SỬ DỤNG LƯỢT CHƠI
// =====================================================

function requestPlay() {

    if (isPlaying || hasPlayed || !activeGame) {

        return;

    }

    if (
        games[activeGame].count &&
        !activeChoice
    ) {

        showToast("Hãy chọn một vị trí trước!");

        return;

    }

    $("confirmGameName").textContent =
        games[activeGame].name;

    $("confirmPlayModal").hidden = false;

    $("confirmPlayBtn").focus();

}

function closeConfirmModal() {

    $("confirmPlayModal").hidden = true;

}

// =====================================================
// 12. NHẬN THƯỞNG TỪ SUPABASE
// =====================================================

async function executeGuestPlay() {

    if (
        isPlaying ||
        hasPlayed ||
        !sessionToken ||
        !activeGame
    ) return;

    if (
        games[activeGame].count &&
        !activeChoice
    ) return;

    closeConfirmModal();

    isPlaying = true;

    const gameType = activeGame;

    $("guestPlayBtn").disabled = true;

    $("backToGamesBtn").disabled = true;

    $("guestGameStatus").textContent =
        "Đang kết nối máy chủ...";

    document.querySelectorAll(".guest-choice")
        .forEach(button => {

            button.disabled = true;

        });

    try {

        const result = await callRPC(
            "play_qr_game",
            {
                p_session_token: sessionToken,
                p_game_type: gameType
            }
        );

        // Máy chủ xác nhận đã sử dụng lượt

        if (!result?.success) {

            if (result?.has_played) {

                hasPlayed = true;

                const restored =
                    await restoreSession();

                if (!restored) {

                    showLockedGames();

                }

                return;

            }

            throw new Error(
                result?.message ||
                "Không thể nhận thưởng."
            );

        }

        // Khóa lượt ngay sau khi máy chủ trả thưởng

        hasPlayed = true;

        guestResult = {

            ...result,

            played_at:
                result.played_at ||
                new Date().toISOString()

        };

        $("remainingPlays").textContent = "0/1";

        document.querySelectorAll(".game-play-btn")
            .forEach(button => {

                button.disabled = true;

            });

        $("guestGameStatus").textContent =
            "Đang mở phần thưởng của bạn...";

        await animateGame(gameType, guestResult);

        showGuestResult(guestResult);

    } catch (error) {

        console.error("Lỗi chơi QR:", error);

        // Kiểm tra lại nếu mất mạng hoặc lỗi hiệu ứng

        try {

            const restored = await restoreSession();

            if (restored && hasPlayed) {

                return;

            }

        } catch (restoreError) {

            console.error(restoreError);

        }

        if (hasPlayed && guestResult) {

            showGuestResult(guestResult, false);

            return;

        }

        // Không tự cấp lại lượt nếu chưa xác minh

        showInvalid(
            "Không thể hoàn thành yêu cầu: " +
            error.message +
            ". Hãy thử lại để kiểm tra lượt chơi."
        );

    } finally {

        isPlaying = false;

    }

}

// =====================================================
// 13. HIỆU ỨNG CỦA 8 TRÒ CHƠI
// =====================================================

async function animateGame(type, result) {

    switch (type) {

        case "wheel":

            await animateWheel();

            break;

        case "box":

            await animateSelectedChoice("🎉");

            break;

        case "scratch":

            await createScratchCard(result);

            break;

        case "dice":

            await animateDice(result);

            break;

        case "envelope":

            await animateLixiOpen(result);

            break;

        case "number":

            await animateSelectedChoice("⭐");

            break;

        case "slot":

            await animateSlot();

            break;

        case "tree":

            await animateSelectedChoice("🌸");

            break;

    }

}

// =====================================================
// 14. HIỆU ỨNG VÒNG QUAY
// =====================================================

async function animateWheel() {

    const wheel = $("guestWheel");

    if (!wheel) return;

    const rotation =
        360 * 6 + Math.floor(Math.random() * 360);

    wheel.style.transition =
        "transform 4.5s cubic-bezier(0.12, 0.7, 0.12, 1)";

    await sleep(50);

    wheel.style.transform =
        `rotate(${rotation}deg)`;

    await sleep(4700);

}

// =====================================================
// 15. HIỆU ỨNG MỞ HỘP, LÌ XÌ, HÁI LỘC
// =====================================================

async function animateSelectedChoice(icon) {

    const selected = document.querySelector(
        ".guest-choice.selected"
    );

    if (!selected) return;

    selected.classList.add("opening");

    await sleep(900);

    const iconElement = selected.querySelector(
        ".choice-icon"
    );

    if (iconElement) {

        iconElement.textContent = icon;

    }

    selected.classList.remove("opening");

    selected.classList.add("opened");

    await sleep(800);

}

// =====================================================
// 16. HIỆU ỨNG XÚC XẮC
// =====================================================


// =====================================================
// TẾT 2027 - XÚC XẮC 3D DÀNH CHO NGƯỜI CHƠI QR
// =====================================================

const guestDicePips = {
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9]
};

const guestDiceRotations = {
    1: [0, 0],
    2: [0, -90],
    3: [-90, 0],
    4: [90, 0],
    5: [0, 90],
    6: [0, 180]
};

// =====================================================
// 1. KIỂM TRA KẾT QUẢ
// =====================================================

function isValidGuestDice(values) {

    return Array.isArray(values)

        && values.length === 3

        && values.every(value =>
            Number.isInteger(value) &&
            value >= 1 &&
            value <= 6
        );

}

// =====================================================
// 2. TẠO 6 MẶT XÚC XẮC
// =====================================================

function createGuestDiceFaces() {

    return Array.from(
        { length: 6 },
        (_, index) => {

            const face = index + 1;

            const pips = guestDicePips[face]
                .map(position => `

                    <span
                        class="guest-dice-pip"
                        style="
                            grid-row:${Math.ceil(position / 3)};
                            grid-column:${(position - 1) % 3 + 1};
                        "
                    ></span>

                `).join("");

            return `

                <div
                    class="guest-dice-face face-${face}"
                    data-face="${face}"
                >

                    ${pips}

                </div>

            `;

        }
    ).join("");

}

// =====================================================
// 3. TẠO 3 VIÊN XÚC XẮC
// =====================================================

function renderGuestDice3D() {

    return `

        <section class="guest-dice3d">

            <div class="guest-dice-heading">

                <h2>🎲 XÚC XẮC TÀI LỘC</h2>

                <p>
                    3 viên xúc xắc - 24 phần thưởng
                </p>

            </div>

            <div
                class="guest-dice-arena"
                id="guestDiceArena"
            >

                ${Array.from(
                    { length: 3 },
                    (_, index) => `

                        <div
                            class="guest-dice-scene"
                            id="guestDiceScene${index + 1}"
                        >

                            <div
                                class="guest-dice-cube"
                                id="guestDiceCube${index + 1}"
                            >

                                ${createGuestDiceFaces()}

                            </div>

                        </div>

                    `
                ).join("")}

            </div>

            <div class="guest-dice-scoreboard">

                ${Array.from(
                    { length: 3 },
                    (_, index) => `

                        <div class="guest-dice-score">

                            <span>
                                Xúc xắc ${index + 1}
                            </span>

                            <strong
                                id="guestDiceValue${index + 1}"
                            >
                                ?
                            </strong>

                        </div>

                    `
                ).join("")}

            </div>

            <div class="guest-dice-total">

                <span>TỔNG ĐIỂM</span>

                <strong id="guestDiceTotal">
                    0
                </strong>

            </div>

            <div
                class="guest-dice-status"
                id="guestDiceStatus"
                aria-live="polite"
            >

                Sẵn sàng thử vận may!

            </div>

            <div
                class="guest-dice-reward"
                id="guestDiceReward"
                hidden
            >

                <h3>🧧 PHẦN THƯỞNG CỦA BẠN</h3>

                <p id="guestDicePrizeName"></p>

                <strong id="guestDicePrizeAmount">
                    0đ
                </strong>

                <p id="guestDiceMessage"></p>

            </div>

        </section>

    `;

}

// =====================================================
// 4. HIỆU ỨNG ĐỔ XÚC XẮC
// =====================================================

async function animateDice(result) {

    const values = result?.dice_result;

    if (!isValidGuestDice(values)) {
        throw new Error("Kết quả xúc xắc không hợp lệ!");
    }

    const status = document.getElementById("guestDiceStatus");
    const totalElement = document.getElementById("guestDiceTotal");
    const rewardPanel = document.getElementById("guestDiceReward");

    rewardPanel.hidden = true;

    status.textContent = "🎲 Đang đổ xúc xắc...";

    totalElement.textContent = "?";

    // XOAY 3 VIÊN XÚC XẮC

    for (let i = 1; i <= 3; i++) {

        const cube = document.getElementById(
            "guestDiceCube" + i
        );

        const scene = document.getElementById(
            "guestDiceScene" + i
        );

        const score = document.getElementById(
            "guestDiceValue" + i
        );

        score.textContent = "?";

        const value = values[i - 1];

        const [x, y] = guestDiceRotations[value];

        cube.style.transition =
            "transform 2.5s cubic-bezier(.12,.65,.2,1)";

        cube.style.transform = `
            rotateX(${1440 + x}deg)
            rotateY(${1800 + y}deg)
        `;

        scene.style.transition = "transform 2.5s ease-out";

        scene.style.transform = `
            translate(
                ${Math.random() * 16 - 8}px,
                ${Math.random() * 28 - 14}px
            )
        `;
    }

    // CHỜ XÚC XẮC DỪNG

    await new Promise(resolve =>
        setTimeout(resolve, 2600)
    );

    // HIỆN ĐIỂM TỪNG VIÊN

    for (let i = 0; i < 3; i++) {

        document.getElementById(
            "guestDiceValue" + (i + 1)
        ).textContent = values[i];

    }

    // TÍNH TỔNG ĐIỂM

    const total =
        Number(values[0]) +
        Number(values[1]) +
        Number(values[2]);

    // HIỂN THỊ TỔNG ĐIỂM

    totalElement.textContent = String(total);

    totalElement.style.display = "block";
    totalElement.style.visibility = "visible";
    totalElement.style.opacity = "1";

    status.textContent =
        "🎲 Kết quả: " +
        values.join(" + ") +
        " = " + total + " điểm";

    // CHỜ 3 GIÂY ĐỂ NGƯỜI CHƠI XEM ĐIỂM

    await new Promise(resolve =>
        setTimeout(resolve, 3000)
    );

    // SAU ĐÓ MỚI HIỆN PHẦN THƯỞNG

    showGuestDiceReward(result);

    status.textContent =
        "🎉 Tổng điểm: " + total + " điểm";

    // GIỮ KẾT QUẢ THÊM 3 GIÂY

    await new Promise(resolve =>
        setTimeout(resolve, 3000)
    );
}

    

// =====================================================
// 5. HIỂN THỊ PHẦN THƯỞNG
// =====================================================

function showGuestDiceReward(result) {

    document.getElementById(
        "guestDicePrizeName"
    ).textContent = result.prize_name;

    document.getElementById(
        "guestDicePrizeAmount"
    ).textContent =

        Number(result.amount || 0)
            .toLocaleString("vi-VN") + "đ";

    document.getElementById(
        "guestDiceMessage"
    ).textContent =

        result.message || "Chúc mừng năm mới!";

    document.getElementById(
        "guestDiceReward"
    ).hidden = false;

    document.getElementById(
        "guestDiceStatus"
    ).textContent =

        "🎉 Đã có kết quả!";
}



// =====================================================
// END - XÚC XẮC 3D QR
// =====================================================

// =====================================================
// 17. HIỆU ỨNG MÁY QUAY TÀI LỘC
// =====================================================

async function animateSlot() {

    const icons = [

        "🧧", "💰", "🎁",
        "🌸", "⭐", "🍀"

    ];

    const reels = [
        ...document.querySelectorAll(".guest-reel")
    ];

    reels.forEach(reel => {

        reel.classList.add("spinning");

    });

    for (let i = 0; i < 30; i++) {

        reels.forEach((reel, index) => {

            if (i < 20 + index * 4) {

                reel.textContent = icons[
                    Math.floor(
                        Math.random() * icons.length
                    )
                ];

            }

        });

        await sleep(90);

    }

    reels.forEach(reel => {

        reel.classList.remove("spinning");

    });

    await sleep(500);

}

// =====================================================
// 18. THẺ CÀO THẬT BẰNG CANVAS
// =====================================================

function createScratchCard(result) {

    return new Promise(resolve => {

        const visual = $("guestGameVisual");

        $("guestGameChoices").innerHTML = "";

        $("guestPlayBtn").hidden = true;

        $("guestGameStatus").textContent =
            "Dùng chuột hoặc ngón tay để cào phiếu!";

        visual.innerHTML = `

            <div class="guest-scratch-panel">

                <h3>
                    🎫 PHIẾU CÀO
                    ${escapeHTML(activeChoice)}
                </h3>

                <div class="guest-scratch-surface">

                    <div class="guest-scratch-prize">

                        <div>🧧</div>

                        <h2>
                            ${escapeHTML(result.prize_name)}
                        </h2>

                        <strong>
                            ${formatMoney(result.amount)}
                        </strong>

                    </div>

                    <canvas
                        id="guestScratchCanvas"
                        width="600"
                        height="300"
                    ></canvas>

                </div>

                <p id="scratchProgress">
                    Đã cào: 0%
                </p>

                <button
                    type="button"
                    id="revealScratchBtn"
                    class="gold-btn full-width"
                >
                    XEM PHẦN THƯỞNG
                </button>

            </div>

        `;

        const canvas = $("guestScratchCanvas");

        const ctx = canvas.getContext(
            "2d",
            {
                willReadFrequently: true
            }
        );

        if (!ctx) {

            resolve();

            return;

        }

        const gradient = ctx.createLinearGradient(
            0,
            0,
            600,
            300
        );

        gradient.addColorStop(0, "#8f949b");

        gradient.addColorStop(0.5, "#e6e8eb");

        gradient.addColorStop(1, "#a1a6ad");

        ctx.fillStyle = gradient;

        ctx.fillRect(0, 0, 600, 300);

        ctx.fillStyle = "#4b5563";

        ctx.font = "bold 36px sans-serif";

        ctx.textAlign = "center";

        ctx.fillText(
            "CÀO ĐỂ NHẬN LỘC",
            300,
            140
        );

        ctx.font = "22px sans-serif";

        ctx.fillText(
            "TẾT 2027",
            300,
            185
        );

        ctx.globalCompositeOperation =
            "destination-out";

        canvas.style.touchAction = "none";

        let scratching = false;

        let completed = false;

        let lastPoint = null;

        function finishScratch() {

            if (completed) return;

            completed = true;

            scratching = false;

            canvas.style.pointerEvents = "none";

            canvas.style.opacity = "0";

            $("scratchProgress").textContent =
                "Đã mở phần thưởng!";

            setTimeout(resolve, 700);

        }

        function getPoint(event) {

            const rect =
                canvas.getBoundingClientRect();

            return {

                x: (event.clientX - rect.left) *
                    canvas.width / rect.width,

                y: (event.clientY - rect.top) *
                    canvas.height / rect.height

            };

        }

        function scratch(event) {

            if (!scratching || completed) return;

            const point = getPoint(event);

            ctx.lineWidth = 55;

            ctx.lineCap = "round";

            ctx.lineJoin = "round";

            ctx.beginPath();

            if (lastPoint) {

                ctx.moveTo(
                    lastPoint.x,
                    lastPoint.y
                );

                ctx.lineTo(point.x, point.y);

                ctx.stroke();

            } else {

                ctx.arc(
                    point.x,
                    point.y,
                    27.5,
                    0,
                    Math.PI * 2
                );

                ctx.fill();

            }

            lastPoint = point;

        }

        function checkProgress() {

            if (completed) return;

            const pixels = ctx.getImageData(
                0,
                0,
                canvas.width,
                canvas.height
            ).data;

            let transparent = 0;

            for (
                let i = 3;
                i < pixels.length;
                i += 4
            ) {

                if (pixels[i] < 20) {

                    transparent++;

                }

            }

            const percent = Math.floor(

                transparent /

                (canvas.width * canvas.height)

                * 100

            );

            $("scratchProgress").textContent =
                `Đã cào: ${percent}%`;

            if (percent >= 65) {

                finishScratch();

            }

        }

        canvas.addEventListener(
            "pointerdown",
            event => {

                if (completed) return;

                scratching = true;

                lastPoint = null;

                canvas.setPointerCapture(
                    event.pointerId
                );

                scratch(event);

            }
        );

        canvas.addEventListener(
            "pointermove",
            scratch
        );

        function stopScratch() {

            scratching = false;

            lastPoint = null;

            checkProgress();

        }

        canvas.addEventListener(
            "pointerup",
            stopScratch
        );

        canvas.addEventListener(
            "pointercancel",
            stopScratch
        );

        $("revealScratchBtn").addEventListener(
            "click",
            finishScratch
        );

    });

}

// =====================================================
// 19. HIỂN THỊ KẾT QUẢ
// =====================================================

function showGuestResult(result, celebrate = true) {

    hasPlayed = true;

    guestResult = result;

    $("resultPlayerName").textContent =

        result.player_name ||

        guestPlayer?.name ||

        "Người chơi";

    $("guestResultPrize").textContent =

        result.prize_name ||

        "Lì xì may mắn";

    $("guestResultAmount").textContent =
        formatMoney(result.amount);

     $("resultGameName").textContent =
    games[result.game_type]?.name ||
    "Trò chơi may mắn";

if (
    result.game_type === "dice" &&
    isValidGuestDice(result.dice_result)
) {

    const values = result.dice_result;

    const total = values.reduce(
        (sum, value) => sum + value,
        0
    );

    $("resultGameName").textContent +=
        " | Xúc xắc: " +
        values.join(" + ") +
        " = " + total + " điểm";
}

    $("resultPlayedTime").textContent =

        result.played_at

        ? new Date(result.played_at)
            .toLocaleString("vi-VN")

        : "—";

    $("remainingPlays").textContent = "0/1";

    $("guestPlayBtn").disabled = true;

    document.querySelectorAll(".game-play-btn")
        .forEach(button => {

            button.disabled = true;

        });

    showScreen("resultScreen");

    if (celebrate) {

        launchGuestConfetti();

    }

}

// =====================================================
// 20. KHÓA TOÀN BỘ TRÒ CHƠI
// =====================================================

function showLockedGames() {

    hasPlayed = true;

    $("remainingPlays").textContent = "0/1";

    $("lockedMessage").textContent =

        "Bạn đã sử dụng lượt chơi duy nhất. " +

        "Tất cả trò chơi đã được khóa.";

    $("viewResultBtn").hidden = !guestResult;

    document.querySelectorAll(".game-play-btn")
        .forEach(button => {

            button.disabled = true;

        });

    showScreen("lockedScreen");

}

// =====================================================
// 21. HIỆU ỨNG PHÁO GIẤY
// =====================================================

function launchGuestConfetti() {

    if (
        window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches
    ) return;

    const canvas = $("confettiCanvas");

    if (!canvas) return;

    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    canvas.width = window.innerWidth;

    canvas.height = window.innerHeight;

    const colors = [

        "#ffd700",
        "#ff375f",
        "#ffffff",
        "#ff9500",
        "#f472b6"

    ];

    const particles = Array.from(
        { length: 120 },
        () => ({

            x: Math.random() * canvas.width,

            y: -Math.random() * canvas.height,

            size: 4 + Math.random() * 7,

            speed: 2 + Math.random() * 5,

            rotation: Math.random() * 360,

            color: colors[
                Math.floor(
                    Math.random() * colors.length
                )
            ]

        })
    );

    const start = performance.now();

    function draw(now) {

        ctx.clearRect(
            0,
            0,
            canvas.width,
            canvas.height
        );

        particles.forEach(particle => {

            particle.y += particle.speed;

            particle.x += Math.sin(
                particle.rotation * 0.03
            );

            particle.rotation += 3;

            ctx.save();

            ctx.translate(
                particle.x,
                particle.y
            );

            ctx.rotate(
                particle.rotation *
                Math.PI / 180
            );

            ctx.fillStyle = particle.color;

            ctx.fillRect(
                0,
                0,
                particle.size,
                particle.size * 0.6
            );

            ctx.restore();

        });

        if (now - start < 4500) {

            requestAnimationFrame(draw);

        } else {

            ctx.clearRect(
                0,
                0,
                canvas.width,
                canvas.height
            );

        }

    }

    requestAnimationFrame(draw);

}

// =====================================================
// 22. GẮN SỰ KIỆN CHO CÁC NÚT
// =====================================================

document.addEventListener(
    "DOMContentLoaded",
    () => {

        $("playerRegisterForm").addEventListener(
            "submit",
            registerGuest
        );

        document.querySelectorAll(".game-play-btn")
            .forEach(button => {

                button.addEventListener(
                    "click",
                    () => openGame(
                        button.dataset.game
                    )
                );

            });

        $("backToGamesBtn").addEventListener(
            "click",
            () => {

                if (!isPlaying) {

                    showGames();

                }

            }
        );

        $("guestPlayBtn").addEventListener(
            "click",
            requestPlay
        );

        $("cancelPlayBtn").addEventListener(
            "click",
            closeConfirmModal
        );

        $("confirmPlayBtn").addEventListener(
            "click",
            executeGuestPlay
        );

        $("viewLockedGamesBtn").addEventListener(
            "click",
            showLockedGames
        );

        $("viewResultBtn").addEventListener(
            "click",
            () => {

                if (guestResult) {

                    showGuestResult(
                        guestResult,
                        false
                    );

                }

            }
        );

        document.addEventListener(
            "keydown",
            event => {

                if (event.key === "Escape") {

                    closeConfirmModal();

                }

            }
        );

        initializeGuestPage();

    }
);

// =====================================================
// KẾT THÚC FILE PLAY.JS
// =====================================================
// ===========================================
// LÌ XÌ TẾT 2027
// ===========================================

let lixiOpening = false;

// Hiển thị phong bao ở giữa màn hình

function showLixiPopup(number) {

    if (isPlaying || hasPlayed) return;

    const popup = document.getElementById("lixiPopup");

    document.getElementById("lixiTitle").textContent =
        "🧧 Lì xì " + String(number).padStart(2, "0");

    document.getElementById("lixiTop")
        .classList.remove("torn");

    document.getElementById("lixiMoney")
        .classList.remove("show-money");

    document.getElementById("lixiAmount").textContent = "";

    document.getElementById("lixiInstruction").textContent =
        "Bạn có muốn mở bao lì xì này?";

    const openBtn = document.getElementById("lixiOpenBtn");

    openBtn.disabled = false;
    openBtn.textContent = "🧧 MỞ LÌ XÌ";
    openBtn.onclick = confirmLixiOpen;

    document.getElementById("lixiCancelBtn").hidden = false;

    lixiOpening = false;

    if (!popup.open) {
        popup.showModal();
    }

}

// Đóng phong bao để chọn lại

function closeLixiPopup() {

    if (lixiOpening) return;

    document.getElementById("lixiPopup").close();

}

// Sử dụng chức năng xác nhận có sẵn của web

function confirmLixiOpen() {

    if (isPlaying || hasPlayed || !activeChoice) return;

    closeLixiPopup();

    requestPlay();

}

// ===========================================
// XÉ PHONG BAO VÀ HIỆN TIỀN
// ===========================================

function animateLixiOpen(result) {

    return new Promise(resolve => {

        const popup = document.getElementById("lixiPopup");

        const top = document.getElementById("lixiTop");

        const money = document.getElementById("lixiMoney");

        const amount = document.getElementById("lixiAmount");

        const instruction =
            document.getElementById("lixiInstruction");

        const openBtn =
            document.getElementById("lixiOpenBtn");

        const cancelBtn =
            document.getElementById("lixiCancelBtn");

        const wrapper =
            popup.querySelector(".lixi-big-wrapper");

        let startX = null;
        let torn = false;

        lixiOpening = true;

        top.classList.remove("torn");
        money.classList.remove("show-money");

        top.style.transform = "";

        amount.textContent = "";

        cancelBtn.hidden = true;

        openBtn.disabled = false;

        openBtn.textContent = "XÉ BAO →";

        instruction.textContent =
            "Kéo sang phải để xé phong bao";

        popup.oncancel = event => {
            if (lixiOpening) event.preventDefault();
        };

        if (!popup.open) {
            popup.showModal();
        }

        // Thực hiện xé bao

        function tearLixi() {

            if (torn) return;

            torn = true;

            openBtn.disabled = true;

            openBtn.textContent = "ĐANG MỞ...";

            instruction.textContent =
                "Đang mở phong bao may mắn...";

            top.style.transform = "";

            top.classList.add("torn");

            // Hiển thị đúng số tiền từ Supabase

            setTimeout(() => {

                amount.textContent =
                    formatMoney(result.amount);

                money.classList.add("show-money");

                instruction.textContent =
                    "🎉 Chúc mừng bạn!";

            }, 650);

            // Chờ hiệu ứng hoàn thành

            setTimeout(() => {

                openBtn.disabled = false;

                openBtn.textContent = "NHẬN THƯỞNG 🎉";

                openBtn.onclick = () => {

                    lixiOpening = false;

                    popup.close();

                    resolve();

                };

            }, 2000);

        }

        // Xé bằng nút bấm

        openBtn.onclick = tearLixi;

        // Xé bằng chuột hoặc ngón tay

        wrapper.onpointerdown = event => {

            if (torn || !event.isPrimary) return;

            startX = event.clientX;

            wrapper.setPointerCapture(event.pointerId);

        };

        wrapper.onpointermove = event => {

            if (startX === null || torn) return;

            const distance = Math.max(
                0,
                event.clientX - startX
            );

            top.style.transform = `
                translateX(${distance * 0.5}px)
                rotate(${distance * 0.08}deg)
            `;

            if (distance >= 80) {

                tearLixi();

            }

        };

        wrapper.onpointerup =
        wrapper.onpointercancel = () => {

            startX = null;

            if (!torn) {

                top.style.transform = "";

            }

        };

    });

}