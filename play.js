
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

let qrTicket = null;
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
    description: "Lắc cây mai để nhận lì xì đầu xuân!",
    button: "🌳 LẮC CÂY",
    count: 0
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

        // Kiểm tra mã QR

        if (!validUUID(qrToken)) {

            showInvalid("Mã QR không hợp lệ.");

            return;

        }

        deviceToken = getDeviceToken();

        // Ghi nhận lượt quét trên Supabase

        const result = await callRPC(
            "qr_scan",
            {
                p_qr_token: qrToken,
                p_device_token: deviceToken
            }
        );

        qrTicket = result?.ticket;

        // Kiểm tra phiên chơi trước đó

        sessionToken = localStorage.getItem(
            sessionKey
        );

        if (validUUID(sessionToken)) {

            const restored = await restoreSession();

            if (restored) return;

        }

        // Kiểm tra mã hết hạn hoặc đã đổi

        if (!result?.success || !qrTicket) {

            showInvalid(
                result?.message ||
                "Mã QR đã hết hạn. Vui lòng quét mã mới."
            );

            return;

        }

        // Hiển thị giao diện đăng ký

        showScreen("registerScreen");

    } catch (error) {

        console.error(error);

        showInvalid(
            "Không thể kết nối: " +
            error.message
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
    "qr_join",
    {
        p_ticket: qrTicket,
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

try {

    $("guestPlayBtn").hidden = false;

    $("guestGameVisual").hidden = false;

    renderGameVisual(gameType);

} catch (error) {

    console.error("Lỗi mở trò chơi:", error);

    $("guestGameStatus").textContent =
        "Lỗi mở trò chơi: " + error.message;

    $("guestPlayBtn").disabled = true;

}

}

// =====================================================
// 8. HIỂN THỊ HÌNH ẢNH TỪNG TRÒ CHƠI
// =====================================================

function renderGameVisual(gameType) {

    $("guestPlayBtn").classList.remove(
    "tet-shake-button"
); 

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
        `
        <span class="lixi-mini">

            <span class="lixi-mini-seal">
              福
            </span>

            <span class="lixi-mini-flower">
                ✿
            </span>

        </span>
        `,
        "Lì xì"
    );

    break;

   case "tree":

    choices.replaceChildren();

    renderTetLuckyTree(visual);

    $("guestPlayBtn").textContent =
        "🌳 LẮC CÂY";

    $("guestPlayBtn").disabled =
        Boolean(hasPlayed || isPlaying);

    $("guestPlayBtn").classList.add(
        "tet-shake-button"
    );

    $("guestGameStatus").textContent =
        "🌸 Nhấn lắc cây để nhận lộc đầu năm!";

    break;
    }}
// =====================================================
// 9. TẠO VÒNG QUAY 24 Ô
// =====================================================

// ============================================
// VÒNG QUAY MAY MẮN 24 Ô - QR
// ============================================

const guestWheelSegments = [
    { code: "p1", label: "1.000đ" },
    { code: "p2", label: "5.000đ" },
    { code: "wheel_plus_1", label: "+1 LƯỢT" },
    { code: "p3", label: "10.000đ" },
    { code: "p4", label: "20.000đ" },
    { code: "wheel_double", label: "X2 TIỀN" },
    { code: "p5", label: "50.000đ" },
    { code: "p6", label: "100.000đ" },
    { code: "wheel_plus_2", label: "+2 LƯỢT" },
    { code: "p7", label: "200.000đ" },
    { code: "p8", label: "May mắn" },
    { code: "wheel_lucky_wish", label: "+1 LƯỢT + CHÚC TẾT" },
    { code: "p9", label: "500.000đ" },
    { code: "p2", label: "5.000đ" },
    { code: "p3", label: "10.000đ" },
    { code: "wheel_plus_1", label: "+1 LƯỢT" },
    { code: "p4", label: "20.000đ" },
    { code: "p5", label: "50.000đ" },
    { code: "wheel_double", label: "X2 TIỀN" },
    { code: "p6", label: "100.000đ" },
    { code: "wheel_plus_2", label: "+2 LƯỢT" },
    { code: "p7", label: "200.000đ" },
    { code: "wheel_lucky_wish", label: "+1 LƯỢT + CHÚC TẾT" },
    { code: "p9", label: "500.000đ" }
];

let guestWheelRotation = 0;

// ============================================
// TẠO GIAO DIỆN VÒNG QUAY
// ============================================

function renderWheel() {

    const visual = $("guestGameVisual");

    guestWheelRotation = 0;

    const colors = [
        "#a90020",
        "#e5a52d",
        "#780014",
        "#f5d36b"
    ];

    const angle = 360 / guestWheelSegments.length;

    // Tạo màu cho 24 ô

    const gradient = guestWheelSegments.map(
        (item, index) => {

            const start = index * angle;

            const end = (index + 1) * angle;

            const color = colors[index % colors.length];

            return `${color} ${start}deg ${end}deg`;

        }

    ).join(", ");

    // Tạo tên phần thưởng

    const labels = guestWheelSegments.map(
        (item, index) => {

            const rotation =
                index * angle + angle / 2 - 90;

            const textColor =
                index % 2 === 0
                    ? "#ffffff"
                    : "#65000d";

            const lines =
                item.code === "wheel_lucky_wish"
                    ? ["+1 LƯỢT +", "CHÚC TẾT"]
                    : [item.label];

            const text = lines.map(
                (line, lineIndex) => {

                    const y =
                        (lineIndex - (lines.length - 1) / 2) * 14;

                    return `
                        <text
                            x="149"
                            y="${y}"
                            dy=".35em"
                            text-anchor="middle"
                            fill="${textColor}"
                        >
                            ${line}
                        </text>
                    `;

                }
            ).join("");

            return `
                <g transform="rotate(${rotation})">
                    ${text}
                </g>
            `;

        }
    ).join("");

    // Hiển thị vòng quay

    visual.innerHTML = `

        <div class="guest-wheel-wrapper">

            <div class="guest-wheel-pointer">
                ▼
            </div>

            <div
                id="guestWheel"
                class="guest-wheel"
                style="background: conic-gradient(${gradient});"
            >

                <svg
                    class="guest-wheel-text"
                    viewBox="-200 -200 400 400"
                    width="100%"
                    height="100%"
                    role="img"
                    aria-label="Vòng quay 24 ô phần thưởng"
                >

                    ${labels}

                </svg>

            </div>

            <div class="guest-wheel-center">
                🧧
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

$("guestPlayBtn").disabled = false;

$("guestGameStatus").textContent =
    "Bạn đã chọn vị trí " + activeChoice;

if (activeGame === "envelope") {

    $("guestGameStatus").textContent =
        "🧧 Bạn đã chọn Lì xì " +
        String(activeChoice).padStart(2, "0");

    showLixiPopup(activeChoice);

}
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

    await animateWheel(result);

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

    await animateSlot(result);

    break;

        case "tree":

    $("guestGameStatus").textContent =
        "🌳 Cây tài lộc đang rung...";

    try {

        await animateTetLuckyTree(
            $("guestGameVisual")
        );

    } catch (animationError) {

        console.error(animationError);

    }

    $("guestGameStatus").textContent =
        "🎉 Lộc đầu xuân đã xuất hiện!";

    break;
    }

}

// =====================================================
// 14. HIỆU ỨNG VÒNG QUAY
// =====================================================

// ============================================
// XÁC ĐỊNH Ô TRÚNG THƯỞNG
// ============================================

function getGuestWinningIndexes(result) {

    const normalize = value =>
        String(value ?? "")
            .normalize("NFC")
            .toUpperCase()
            .replace(/\s/g, "");

    const prizeName = normalize(result.prize_name);

    const amount = Number(result.amount);

    let prizeCode = result.prize_code;

    // Kiểm tra mã phần thưởng

    const hasCode = guestWheelSegments.some(
        item => item.code === prizeCode
    );

    // Nếu máy chủ không trả mã phù hợp,
    // tìm theo tên phần thưởng

    if (!hasCode) {

        const matchedName = guestWheelSegments.find(
            item => normalize(item.label) === prizeName
        );

        prizeCode = matchedName?.code;

    }

    // Tìm theo số tiền nếu không có mã

    if (
        !prizeCode &&
        !result.prize_code &&
        amount > 0 &&
        !/LƯỢT|X2|NHÂN|CHÚC/.test(prizeName)
    ) {

        const matchedAmount = guestWheelSegments.find(
            item => {

                if (!item.label.endsWith("đ")) {
                    return false;
                }

                const value = Number(
                    item.label.replace(/\D/g, "")
                );

                return value === amount;

            }
        );

        prizeCode = matchedAmount?.code;

    }

    // Tìm tất cả các ô có cùng phần thưởng

    return guestWheelSegments
        .map((item, index) => {

            if (item.code !== prizeCode) {

                return -1;

            }

            // Tránh chỉ nhầm mệnh giá

            if (
                item.label.endsWith("đ") &&
                result.amount != null &&
                result.amount !== ""
            ) {

                const value = Number(
                    item.label.replace(/\D/g, "")
                );

                if (value !== amount) {

                    return -1;

                }

            }

            return index;

        })
        .filter(index => index !== -1);

}

// ============================================
// HIỆU ỨNG QUAY NHANH RỒI CHẬM DẦN
// ============================================

async function animateWheel(result) {

    const wheel = $("guestWheel");

    if (!wheel) return;

    const matchingIndexes =
        getGuestWinningIndexes(result);

    // Nếu không tìm được ô phù hợp,
    // giữ kết quả thực tế do Supabase trả về

    if (!matchingIndexes.length) {

        console.warn(
            "Không tìm thấy ô phù hợp:",
            result.prize_code,
            result.prize_name
        );

        return;

    }

    // Chọn một trong các ô trùng phần thưởng

    const selectedIndex = matchingIndexes[
        Math.floor(
            Math.random() * matchingIndexes.length
        )
    ];

    const sectorAngle =
        360 / guestWheelSegments.length;

    // Tâm của ô trúng thưởng

    const centerAngle =
        selectedIndex * sectorAngle +
        sectorAngle / 2;

    // Góc quay hiện tại

    const currentAngle =
        ((guestWheelRotation % 360) + 360) % 360;

    // Tính góc để kim chỉ đúng ô

    const targetOffset =
        (360 - centerAngle - currentAngle + 360) % 360;

    // Quay 6 vòng

    guestWheelRotation +=
        360 * 6 + targetOffset;

    $("guestGameStatus").textContent =
        "🎡 Vòng quay đang tìm tài lộc...";

    // Hiệu ứng quay

   // Cố định tâm quay

wheel.style.transformOrigin = "50% 50%";

// Chờ trình duyệt cập nhật giao diện

await new Promise(resolve => {
    requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
    });
});

// Quay nhanh rồi chậm dần

wheel.style.transition =
    "transform 5.5s cubic-bezier(0.12,0.65,0.15,1)";

wheel.style.transform =
    `rotate(${guestWheelRotation}deg)`;

// Chờ vòng quay dừng

await sleep(5600);

    $("guestGameStatus").textContent =
        "🎉 Chúc mừng bạn đã nhận được phần thưởng!";

    // Giữ kết quả trước khi mở bảng thưởng

    await sleep(1200);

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

// =========================================
// MÁY QUAY TÀI LỘC QR - 24 TỔ HỢP
// =========================================

async function animateSlot(result) {

    const icons = [
        "🌼",
        "🧧",
        "🍊",
        "🏮",
        "🪙",
        "💰"
    ];

    const combinations = [

        "012", "123", "234",

        "345", "450", "501",

        "001", "112", "223",

        "334", "445", "550",

        "010", "121", "232",

        "343", "454", "505",

        "000", "111", "222",

        "333", "444", "555"

    ];

    const machine = $("qrSlotMachine");

    const lever = $("qrSlotLever");

    const reels = [
        ...document.querySelectorAll(".qr-slot-strip")
    ];

    if (!machine || reels.length !== 3) return;

    const comboId = Number(result?.slot_combo);

    const combination = combinations[comboId - 1];

    if (!combination) {

        console.warn(
            "Supabase chưa trả về slot_combo."
        );

        return;

    }

    machine.classList.add("qr-slot-running");

    lever.disabled = true;

    $("guestGameStatus").textContent =
        "🎰 Máy quay đang tìm tài lộc...";

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    async function spinReel(reel, index) {

        const finalIcon = icons[
            Number(combination[index])
        ];

        const oldIcon =
            reel.firstElementChild.textContent;

        if (reducedMotion ||
            typeof reel.animate !== "function") {

            reel.firstElementChild.textContent =
                finalIcon;

            return;

        }

        const symbols = [oldIcon];

        const count = 24 + index * 8;

        for (let i = 0; i < count; i++) {

            symbols.push(
                icons[(i + index) % icons.length]
            );

        }

        symbols.push(finalIcon);

        reel.replaceChildren(
            ...symbols.map(icon => {

                const span = document.createElement("span");

                span.textContent = icon;

                return span;

            })
        );

        const height =
            reel.firstElementChild.offsetHeight;

        const distance =
            height * (symbols.length - 1);

        const animation = reel.animate(

            [
                {
                    transform: "translateY(0)"
                },

                {
                    transform:
                        `translateY(-${distance}px)`
                }
            ],

            {
                duration: 1800 + index * 600,

                easing:
                    "cubic-bezier(.15,.65,.15,1)",

                fill: "forwards"
            }

        );

        try {

            await animation.finished;

        } finally {

            reel.replaceChildren(
                reel.lastElementChild
            );

            animation.cancel();

        }

        reel.parentElement.classList.add(
            "qr-reel-stopped"
        );

    }

    try {

        await Promise.allSettled(

            reels.map((reel, index) =>
                spinReel(reel, index)
            )

        );

        machine.classList.add("qr-slot-win");

        $("guestGameStatus").textContent =
            "🎁 " + result.prize_name;

        await new Promise(
            resolve => setTimeout(resolve, 1200)
        );

    } finally {

        machine.classList.remove(
            "qr-slot-running"
        );

        lever.disabled = hasPlayed;

    }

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
// ==========================================
// HIỆU ỨNG LẮC CÂY RƠI LÌ XÌ
// ==========================================
// ==========================================
// HIỆU ỨNG LẮC CÂY TÀI LỘC 2027
// ==========================================

async function animateTetLuckyTree(container) {

    const stage = container.querySelector(
        ".tet-tree-stage"
    );

    if (!stage) return;

    const tree = stage.querySelector(
        ".tet-tree-body"
    );

    const gifts = Array.from(
        stage.querySelectorAll(".tet-hanging-gift")
    );

    if (!tree || !gifts.length) return;

    const wait = ms =>
        new Promise(resolve => setTimeout(resolve, ms));

    if (
        window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches ||
        !stage.animate
    ) {
        return;
    }

    // ======================================
    // 1. BẮT ĐẦU LẮC CÂY
    // ======================================

    stage.classList.remove("tree-revealing");

    stage.classList.add("tree-active");

    tree.classList.add("is-shaking");

    // ======================================
    // 2. TẠO 60 CÁNH HOA MAI
    // ======================================

    for (let i = 0; i < 60; i++) {

        const petal = document.createElement("div");

        petal.className = "tree-petal-2027";

        petal.style.left =
            12 + Math.random() * 76 + "%";

        petal.style.top =
            8 + Math.random() * 45 + "%";

        const size = 5 + Math.random() * 8;

        petal.style.width = size + "px";

        petal.style.height = size * 1.4 + "px";

        stage.appendChild(petal);

        const drift = (Math.random() - 0.5) *
            stage.clientWidth * 0.35;

        const fall = stage.clientHeight *
            (0.35 + Math.random() * 0.3);

        const animation = petal.animate(

            [
                {
                    transform:
                        "translate(0,0) rotate(0deg)",

                    opacity: 0
                },

                {
                    transform: `
                        translate(
                            ${drift * 0.4}px,
                            ${fall * 0.15}px
                        )
                        rotate(120deg)
                    `,

                    opacity: 1,

                    offset: 0.25
                },

                {
                    transform: `
                        translate(
                            ${-drift * 0.4}px,
                            ${fall * 0.5}px
                        )
                        rotate(360deg)
                    `,

                    opacity: 1,

                    offset: 0.6
                },

                {
                    transform: `
                        translate(
                            ${drift}px,
                            ${fall}px
                        )
                        rotate(720deg)
                    `,

                    opacity: 0
                }
            ],

            {
                duration: 1500 + Math.random() * 1700,

                delay: Math.random() * 1900,

                easing: "ease-in",

                fill: "both"
            }

        );

        animation.finished
            .catch(() => {})
            .finally(() => petal.remove());

    }

    // ======================================
    // 3. TẠO 35 HẠT SÁNG
    // ======================================

    for (let i = 0; i < 35; i++) {

        const star = document.createElement("div");

        star.className = "tree-sparkle-2027";

        star.textContent = "✦";

        star.style.left =
            10 + Math.random() * 80 + "%";

        star.style.top =
            5 + Math.random() * 70 + "%";

        stage.appendChild(star);

        const effect = star.animate(

            [
                {
                    transform: "scale(0) rotate(0deg)",
                    opacity: 0
                },

                {
                    transform: "scale(1.5) rotate(90deg)",
                    opacity: 1
                },

                {
                    transform: "scale(0) rotate(180deg)",
                    opacity: 0
                }
            ],

            {
                duration: 600 + Math.random() * 900,

                delay: Math.random() * 2300,

                fill: "both"
            }

        );

        effect.finished
            .catch(() => {})
            .finally(() => star.remove());

    }

    // ======================================
    // 4. CHỜ CÂY LẮC 3 GIÂY
    // ======================================

    await wait(3000);

    tree.classList.remove("is-shaking");

    stage.classList.remove("tree-active");

    stage.classList.add("tree-revealing");

    if (!stage.isConnected) return;

    // ======================================
    // 5. CHỌN BAO LÌ XÌ RƠI
    // ======================================

    const randomIndex = Math.floor(
        Math.random() * gifts.length
    );

    const winner = gifts[randomIndex];

    winner.classList.add("tree-winner");

    winner.style.transformOrigin = "center";

    // Phát sáng trước khi rơi

    await wait(600);

    if (!stage.isConnected) return;

    winner.classList.add("is-falling");

    const stageRect =
        stage.getBoundingClientRect();

    const giftRect =
        winner.getBoundingClientRect();

    const x = stageRect.left +
        stageRect.width / 2 -
        giftRect.left -
        giftRect.width / 2;

    const y = stageRect.top +
        stageRect.height * 0.80 -
        giftRect.top -
        giftRect.height / 2;

    // ======================================
    // 6. BAO LÌ XÌ RƠI XUỐNG
    // ======================================

    const falling = winner.animate(

        [
            {
                transform:
                    "translate(0,0) rotate(0deg) scale(1)"
            },

            {
                transform: `
                    translate(
                        ${x * 0.25}px,
                        ${y * 0.10}px
                    )
                    rotate(-22deg)
                    scale(1.2)
                `,

                offset: 0.3
            },

            {
                transform: `
                    translate(
                        ${x * 0.7}px,
                        ${y * 0.55}px
                    )
                    rotate(20deg)
                    scale(1.6)
                `,

                offset: 0.7
            },

            {
                transform: `
                    translate(
                        ${x}px,
                        ${y}px
                    )
                    rotate(0deg)
                    scale(2)
                `
            }
        ],

        {
            duration: 1000,

            easing: "ease-in",

            fill: "forwards"
        }

    );

    await falling.finished;

    // ======================================
    // 7. BAO LÌ XÌ NẢY NHẸ
    // ======================================

    const bounce = winner.animate(

        [
            {
                transform: `
                    translate(${x}px, ${y}px)
                    scale(2)
                `
            },

            {
                transform: `
                    translate(${x}px, ${y - 28}px)
                    scale(2.2)
                `
            },

            {
                transform: `
                    translate(${x}px, ${y}px)
                    scale(2)
                `
            }
        ],

        {
            duration: 400,

            easing: "ease-in-out",

            fill: "forwards"
        }

    );

    await bounce.finished;

    // ======================================
    // 8. PHÓNG TO GIỮA MÀN HÌNH CÂY
    // ======================================

    const centerY =
        stageRect.top +
        stageRect.height / 2 -
        giftRect.top -
        giftRect.height / 2;

    const zoom = winner.animate(

        [
            {
                transform: `
                    translate(${x}px, ${y}px)
                    scale(2)
                `
            },

            {
                transform: `
                    translate(${x}px, ${centerY}px)
                    scale(5)
                `,

                filter: "brightness(1.2)"
            }
        ],

        {
            duration: 700,

            easing: "cubic-bezier(.2,.8,.2,1)",

            fill: "forwards"
        }

    );

    await zoom.finished;

    // ======================================
    // 9. PHÁO SÁNG XUNG QUANH BAO
    // ======================================

    for (let i = 0; i < 32; i++) {

        const spark = document.createElement("div");

        spark.className = "tree-sparkle-2027";

        spark.textContent = "✦";

        spark.style.left = "50%";

        spark.style.top = "50%";

        stage.appendChild(spark);

        const angle = Math.random() * Math.PI * 2;

        const distance =
            stage.clientWidth *
            (0.15 + Math.random() * 0.25);

        const dx = Math.cos(angle) * distance;

        const dy = Math.sin(angle) * distance;

        const burst = spark.animate(

            [
                {
                    transform:
                        "translate(0,0) scale(1)",

                    opacity: 1
                },

                {
                    transform: `
                        translate(${dx}px, ${dy}px)
                        scale(0)
                        rotate(360deg)
                    `,

                    opacity: 0
                }
            ],

            {
                duration: 600 + Math.random() * 500,

                easing: "ease-out",

                fill: "forwards"
            }

        );

        burst.finished
            .catch(() => {})
            .finally(() => spark.remove());

    }

    await wait(900);

    }
    // ==========================================
// SỬA NÚT MỞ CÂY TÀI LỘC QR
// ==========================================

function openQRTreeGame() {

    if (isPlaying) return;

    if (hasPlayed) {

        showLockedGames();

        return;

    }

    try {

        activeGame = "tree";

        activeChoice = null;

        showScreen("gameScreen");

        $("activeGameIcon").textContent = "🌳";

        $("activeGameTitle").textContent =
            "Cây tài lộc";

        $("activeGameDescription").textContent =
            "Lắc cây mai để nhận lì xì đầu xuân!";

        const visual = $("guestGameVisual");

        const choices = $("guestGameChoices");

        const button = $("guestPlayBtn");

        visual.innerHTML = "";

        choices.innerHTML = "";

        visual.hidden = false;

        button.hidden = false;

        button.disabled = false;

        button.textContent = "🌳 LẮC CÂY";

        button.classList.add("tet-shake-button");

        $("backToGamesBtn").disabled = false;

        $("guestGameStatus").textContent =
            "🌸 Nhấn lắc cây để nhận tài lộc!";

        games.tree.count = 0;

        if (typeof renderTetLuckyTree !== "function") {

            throw new Error(
                "Thiếu hàm renderTetLuckyTree trong play.js"
            );

        }

        renderTetLuckyTree(visual);

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });

    } catch (error) {

        console.error("Lỗi cây tài lộc:", error);

        $("guestGameStatus").textContent =
            "⚠️ " + error.message;

        $("guestPlayBtn").disabled = true;

    }

}

// Bắt sự kiện riêng cho nút Cây tài lộc

document.addEventListener("click", function (event) {

    const button = event.target.closest(
        '.game-play-btn[data-game="tree"]'
    );

    if (!button || button.disabled) return;

    event.preventDefault();

    event.stopImmediatePropagation();

    openQRTreeGame();

}, true);
// ==========================================
// TẠO CÂY TÀI LỘC QR - TẾT 2027
// 24 BAO LÌ XÌ + HOA MAI VÀNG
// ==========================================

function renderTetLuckyTree(container) {

    if (!container) return;

    // Vị trí 24 bao lì xì trên cây

    const gifts = [

        [37, 13],
        [48, 9],
        [59, 13],

        [24, 23],
        [35, 25],
        [48, 21],
        [61, 25],
        [72, 23],

        [12, 36],
        [24, 38],
        [36, 37],
        [48, 34],
        [60, 37],
        [72, 38],
        [83, 36],

        [17, 51],
        [30, 50],
        [43, 48],
        [56, 50],
        [69, 51],
        [80, 50],

        [28, 63],
        [47, 62],
        [66, 63]

    ];

    // Các cụm hoa và lá cây

    const clusters = [

        [250, 65, 80, 48],

        [170, 125, 95, 60],
        [330, 125, 95, 60],

        [100, 195, 80, 60],
        [210, 190, 100, 75],
        [355, 200, 110, 70],

        [145, 270, 115, 65],
        [270, 260, 100, 70],
        [390, 265, 75, 60],

        [190, 320, 75, 45],
        [310, 320, 80, 45]

    ];

    let flowers = "";

    let leaves = "";

    let seed = 2027;

    function randomTree() {

        seed = (seed * 16807) % 2147483647;

        return seed / 2147483647;

    }

    // ======================================
    // TẠO LÁ CÂY
    // ======================================

    clusters.forEach(([cx, cy, rx, ry]) => {

        for (let i = 0; i < 32; i++) {

            const angle =
                randomTree() * Math.PI * 2;

            const distance =
                Math.sqrt(randomTree());

            const x = cx +
                Math.cos(angle) * rx * distance;

            const y = cy +
                Math.sin(angle) * ry * distance;

            const rotation =
                randomTree() * 180;

            const colors = [

                "#28743f",
                "#429447",
                "#5da443",
                "#21723d",
                "#8db940",
                "#367f32"

            ];

            const color = colors[
                Math.floor(randomTree() * colors.length)
            ];

            leaves += `

                <ellipse
                    cx="${x}"
                    cy="${y}"
                    rx="13"
                    ry="5.5"
                    fill="${color}"
                    transform="rotate(
                        ${rotation} ${x} ${y}
                    )"
                />

            `;

        }

        // ==================================
        // TẠO HOA MAI 5 CÁNH
        // ==================================

        for (let i = 0; i < 19; i++) {

            const angle =
                randomTree() * Math.PI * 2;

            const distance =
                Math.sqrt(randomTree());

            const x = cx +
                Math.cos(angle) * rx * distance;

            const y = cy +
                Math.sin(angle) * ry * distance;

            const size =
                0.55 + randomTree() * 0.65;

            flowers += `

                <g transform="
                    translate(${x} ${y})
                    scale(${size})
                    rotate(${randomTree() * 90})
                ">

                    ${Array.from(
                        { length: 5 },

                        (_, index) => `

                            <ellipse
                                cx="0"
                                cy="-6"
                                rx="4.7"
                                ry="6.5"
                                fill="#ffda38"
                                stroke="#ffae16"
                                stroke-width="0.6"
                                transform="rotate(${index * 72})"
                            />

                        `
                    ).join("")}

                    <circle
                        cx="0"
                        cy="0"
                        r="3.2"
                        fill="#eb7611"
                    />

                    <circle
                        cx="0"
                        cy="0"
                        r="1.3"
                        fill="#fff8bd"
                    />

                </g>

            `;

        }

    });

    // ======================================
    // HIỂN THỊ CÂY TÀI LỘC
    // ======================================

    container.innerHTML = `

        <div class="tet-tree-stage">

            <div class="tet-tree-glow"></div>

            <div class="tet-tree-shadow"></div>

            <div class="tet-tree-body">

                <svg
                    class="tet-tree-svg"
                    viewBox="0 0 500 540"
                    aria-hidden="true">

                    <defs>

                        <linearGradient id="tetTrunk">

                            <stop
                                offset="0%"
                                stop-color="#48200d"
                            />

                            <stop
                                offset="45%"
                                stop-color="#a65b25"
                            />

                            <stop
                                offset="100%"
                                stop-color="#55230d"
                            />

                        </linearGradient>

                    </defs>

                    <!-- THÂN CÂY -->

                    <path

                        d="
                            M213 470
                            Q250 413 225 345
                            Q199 285 251 225
                            Q267 190 245 115
                            Q283 168 275 235
                            Q247 300 270 351
                            Q292 416 289 470
                            Z
                        "

                        fill="url(#tetTrunk)"

                    />

                    <!-- CÀNH CÂY -->

                    <g
                        fill="none"
                        stroke="#75401d"
                        stroke-linecap="round">

                        <path
                            d="M245 355 Q195 305 95 276 Q60 255 55 210"
                            stroke-width="15"
                        />

                        <path
                            d="M246 347 Q337 300 425 259 Q456 239 451 199"
                            stroke-width="15"
                        />

                        <path
                            d="M240 288 Q143 240 93 172"
                            stroke-width="13"
                        />

                        <path
                            d="M253 258 Q352 225 404 153"
                            stroke-width="13"
                        />

                        <path
                            d="M249 230 Q191 175 144 113"
                            stroke-width="10"
                        />

                        <path
                            d="M264 216 Q321 168 343 99"
                            stroke-width="10"
                        />

                        <path
                            d="M252 194 Q228 107 249 39"
                            stroke-width="9"
                        />

                        <path
                            d="M132 290 Q108 244 148 184"
                            stroke-width="7"
                        />

                        <path
                            d="M341 306 Q376 271 360 184"
                            stroke-width="7"
                        />

                        ${gifts.map(([x, y]) => `

                            <path

                                d="
                                    M250 275
                                    Q${(x + 3.2) * 5}
                                    ${y * 5.4 + 40}
                                    ${(x + 3.2) * 5}
                                    ${y * 5.4 - 15}
                                "

                                stroke-width="3"

                            />

                        `).join("")}

                    </g>

                    <!-- LÁ CÂY -->

                    ${leaves}

                    <!-- HOA MAI -->

                    ${flowers}

                </svg>

                <!-- 24 BAO LÌ XÌ -->

                ${gifts.map(([x, y], index) => `

                    <div

                        class="tet-hanging-gift"

                        data-gift="${index + 1}"

                        style="
                            left:${x}%;
                            top:${y}%;
                            --delay:-${index * 0.17}s;
                        "

                    >

                        <div class="tet-gift-string"></div>

                        <div class="tet-gift-paper">

                            <div class="tet-gift-seal">

                                福

                            </div>

                        </div>

                    </div>

                `).join("")}

            </div>

            <!-- CHẬU CÂY -->

            <div class="tet-tree-pot">

                LỘC

            </div>

            <div class="tet-pot-top"></div>

        </div>

    `;

}