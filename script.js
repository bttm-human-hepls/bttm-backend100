<meta name='viewport' content='width=device-width, initial-scale=1'/>const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const ADMIN_CHAT_ID = process.env.TELEGRAM_ADMIN_CHAT_ID;

app.post('/api/send-telegram', async (req, res) => {
    try {
        const { transactionData, txId } = req.body;
        
        const amount = transactionData.amount || 0;
        const charge = amount >= 50 ? Math.max(5, Math.floor(amount / 1000) * 5) : 0;
        const date = new Date().toLocaleString('bn-BD');
        
        const message = `⚡ B.T.T.M NEW TRANSACTION ⚡

🆔 ID: ${txId}
📅 Date: ${date}
👤 Sender: ${transactionData.fullName}
📱 Sender No: ${transactionData.senderNumber}
💰 Amount: ৳${amount}
${charge > 0 ? `💸 Service Charge: ৳${charge}\n📊 Net Amount: ৳${amount - charge}` : ''}
📱 Receiver: ${transactionData.receiverNumber}
🔖 TrxID: ${transactionData.trxId}
📊 Status: ⏳ PENDING`;

        await axios.post(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            chat_id: ADMIN_CHAT_ID,
            text: message,
            parse_mode: 'HTML'
        });
        
        res.json({ success: true });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/', (req, res) => {
    res.json({ message: 'B.T.T.M Backend is running!' });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});<script>// ===========================================
// 🔐 FIREBASE CONFIGURATION
// ===========================================
const firebaseConfig = {
    apiKey: "AIzaSyCJ-0i3NtIp6x1-_Q6aq4XRBVZM84_mzBQ",
    authDomain: "bttm-transaction.firebaseapp.com",
    projectId: "bttm-transaction",
    storageBucket: "bttm-transaction.firebasestorage.app",
    messagingSenderId: "850544564921",
    appId: "1:850544564921:web:613f70ef84ea1cf388d968"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

// ===========================================
// 🌐 GLOBAL VARIABLES
// ===========================================
let currentUser = null;
let selectedFrom = null;
let selectedTo = null;
let countdownInterval = null;
let rateLimit = { lastSubmit: 0, count: 0, MAX_PER_HOUR: 5 };

// ⚠️ আপনার Render.com URL এখানে দিন
const API_SERVER_URL = 'https://bttm-backend.onrender.com';

// ===========================================
// 🔧 UTILITY FUNCTIONS
// ===========================================

function showLoading(show) {
    const overlay = document.getElementById('loadingOverlay');
    if (show) overlay.classList.add('active');
    else overlay.classList.remove('active');
}

function showPopup(message, isError = false) {
    const popup = document.getElementById('customPopup');
    document.getElementById('popupText').innerText = message;
    popup.classList.add('show');
    if (isError) popup.classList.add('error');
    setTimeout(() => {
        popup.classList.remove('show');
        popup.classList.remove('error');
    }, 3000);
}

function checkNetwork() {
    const badge = document.getElementById('networkBadge');
    const statusDiv = document.getElementById('networkStatus');
    if (navigator.onLine) {
        badge.className = 'network-badge online';
        badge.innerHTML = '<i class="fas fa-wifi"></i><span>Online</span>';
        statusDiv.className = 'network-status online';
        statusDiv.innerHTML = '<i class="fas fa-wifi"></i><span>Online</span>';
    } else {
        badge.className = 'network-badge offline';
        badge.innerHTML = '<i class="fas fa-wifi-slash"></i><span>Offline</span>';
        statusDiv.className = 'network-status offline';
        statusDiv.innerHTML = '<i class="fas fa-wifi-slash"></i><span>Offline</span>';
        showPopup('No internet connection!', true);
    }
}

window.addEventListener('online', checkNetwork);
window.addEventListener('offline', checkNetwork);
checkNetwork();

function validatePhone(phone) {
    return /^01[3-9]\d{8}$/.test(phone);
}

function validateAmount(amount) {
    const num = parseFloat(amount);
    return num >= 50 && num <= 50000;
}

function calculateServiceCharge(amount) {
    amount = parseFloat(amount) || 0;
    if (amount < 50) return 0;
    return Math.max(5, Math.floor(amount / 1000) * 5);
}

window.updateServiceCharge = function() {
    const amount = parseFloat(document.getElementById('amountSent').value) || 0;
    const charge = calculateServiceCharge(amount);
    const notice = document.getElementById('serviceChargeNotice');
    if (charge > 0) {
        notice.style.display = 'flex';
        document.getElementById('serviceChargeText').innerHTML = `Service charge of ৳${charge} will be deducted. Net: ৳${amount - charge}`;
    } else {
        notice.style.display = 'none';
    }
};

// ===========================================
// 📨 Telegram Notification via Backend
// ===========================================

async function sendTelegramNotification(transactionData, txId) {
    try {
        const response = await axios.post(`${API_SERVER_URL}/api/send-telegram`, {
            transactionData: transactionData,
            txId: txId,
            userId: currentUser?.uid,
            userEmail: currentUser?.email
        });
        return response.data.success;
    } catch (error) {
        console.error('Telegram API error:', error);
        return false;
    }
}

// ===========================================
// 💰 TRANSACTION FUNCTIONS
// ===========================================

function checkRateLimit() {
    const now = Date.now();
    if (now - rateLimit.lastSubmit < 3600000) {
        if (rateLimit.count >= rateLimit.MAX_PER_HOUR) {
            showPopup('Rate limit exceeded. Try again later.', true);
            return false;
        }
    } else {
        rateLimit.count = 0;
        rateLimit.lastSubmit = now;
    }
    return true;
}

async function saveTransactionToFirebase(transactionData) {
    if (!currentUser) return false;
    if (!checkRateLimit()) return false;

    showLoading(true);
    try {
        const docRef = await db.collection('transactions').add({
            ...transactionData,
            userId: currentUser.uid,
            userEmail: currentUser.email,
            userDisplayName: currentUser.displayName || 'Unknown',
            timestamp: firebase.firestore.FieldValue.serverTimestamp(),
            status: 'pending',
            serviceCharge: calculateServiceCharge(transactionData.amount)
        });

        rateLimit.count++;
        rateLimit.lastSubmit = Date.now();

        await sendTelegramNotification(transactionData, docRef.id);
        
        showPopup('✅ Transaction submitted!');
        return true;
    } catch (error) {
        showPopup('❌ Failed to save', true);
        return false;
    } finally {
        showLoading(false);
    }
}

async function submitTransaction() {
    const name = document.getElementById('senderName').value.trim();
    const senderNum = document.getElementById('senderNumber').value.trim();
    const amount = document.getElementById('amountSent').value.trim();
    const receiverNum = document.getElementById('receiverNumberField').value.trim();
    const trx = document.getElementById('finalTrxId').value || document.getElementById('trxIdInput').value;

    if (!name || !senderNum || !amount || !receiverNum || !trx) {
        showPopup('⚠️ Please fill all fields', true);
        return false;
    }
    if (!document.getElementById('errorCheckbox').checked) {
        showPopup('⚠️ Please accept disclaimer', true);
        return false;
    }
    if (!selectedFrom || !selectedTo) {
        showPopup('⚠️ Select sender & receiver', true);
        return false;
    }
    if (!validatePhone(senderNum) || !validatePhone(receiverNum)) {
        showPopup('⚠️ Invalid phone number', true);
        return false;
    }

    const amountNum = parseFloat(amount);
    if (!validateAmount(amountNum)) {
        showPopup('⚠️ Amount must be 50-50,000 BDT', true);
        return false;
    }

    const fromMap = { bkash: 'bKash', rocket: 'Rocket', nagad: 'Nagad' };
    const toMap = { bkash: 'bKash', rocket: 'Rocket', nagad: 'Nagad' };

    return await saveTransactionToFirebase({
        fullName: name,
        senderNumber: senderNum,
        amount: amountNum,
        receiverNumber: receiverNum,
        trxId: trx,
        fromAccount: fromMap[selectedFrom],
        toAccount: toMap[selectedTo],
        disclaimer: true
    });
}

// ===========================================
// 📋 LOAD USER HISTORY
// ===========================================

async function loadUserHistory() {
    if (!currentUser) return;

    showLoading(true);
    try {
        const snapshot = await db.collection('transactions')
            .where('userId', '==', currentUser.uid)
            .orderBy('timestamp', 'desc')
            .limit(50)
            .get();

        const historyList = document.getElementById('historyList');
        if (snapshot.empty) {
            historyList.innerHTML = `<div class="empty-state"><i class="fas fa-receipt"></i><p>No transactions yet</p></div>`;
            return;
        }

        let html = '';
        snapshot.forEach(doc => {
            const t = doc.data();
            let date = 'N/A';
            if (t.timestamp) {
                try {
                    date = new Date(t.timestamp.toDate()).toLocaleString('bn-BD');
                } catch (e) {}
            }
            html += `<div class="history-card">
                <div class="history-header">
                    <span class="history-date">${date}</span>
                    <span class="history-status status-${t.status || 'pending'}">${t.status || 'pending'}</span>
                </div>
                <div class="history-details">
                    <div><strong>From:</strong> ${t.fromAccount || 'N/A'}</div>
                    <div><strong>To:</strong> ${t.toAccount || 'N/A'}</div>
                    <div><strong>Amount:</strong> <span class="history-amount">৳${t.amount}</span></div>
                    <div><strong>TrxID:</strong> ${t.trxId || 'N/A'}</div>
                </div>
            </div>`;
        });
        historyList.innerHTML = html;

        const usersSnapshot = await db.collection('users').get();
        const count = usersSnapshot.size;
        if (count > 0) {
            document.getElementById('happyClientsCount').innerHTML = count > 1000 ? Math.round(count / 1000) + 'K+' : count + '+';
        }
    } catch (error) {
        showPopup('Failed to load history', true);
    } finally {
        showLoading(false);
    }
}

// ===========================================
// 🔐 AUTHENTICATION FUNCTIONS
// ===========================================

window.switchAuthTab = function(tab) {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));

    if (tab === 'login') {
        document.querySelectorAll('.auth-tab')[0].classList.add('active');
        document.getElementById('loginForm').classList.add('active');
    } else {
        document.querySelectorAll('.auth-tab')[1].classList.add('active');
        document.getElementById('registerForm').classList.add('active');
    }
};

window.registerUser = function() {
    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const phone = document.getElementById('regPhone').value.trim();
    const password = document.getElementById('regPassword').value;

    if (!name || !email || !phone || !password) {
        showPopup('All fields required', true);
        return;
    }
    if (!validatePhone(phone)) {
        showPopup('Invalid phone number', true);
        return;
    }
    if (password.length < 6) {
        showPopup('Password min 6 characters', true);
        return;
    }

    showLoading(true);
    auth.createUserWithEmailAndPassword(email, password)
        .then(userCredential => {
            const user = userCredential.user;
            return db.collection('users').doc(user.uid).set({
                name, email, phone,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                isAdmin: false
            }).then(() => user.updateProfile({ displayName: name }));
        })
        .then(() => {
            showPopup('Registration successful! Please login.');
            switchAuthTab('login');
        })
        .catch(err => showPopup(err.message, true))
        .finally(() => showLoading(false));
};

window.loginUser = function() {
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (!email || !password) {
        showPopup('Please enter email and password', true);
        return;
    }

    showLoading(true);
    auth.signInWithEmailAndPassword(email, password)
        .then(userCredential => {
            currentUser = userCredential.user;
            document.getElementById('authContainer').style.display = 'none';
            document.getElementById('appContainer').classList.add('active');
            document.getElementById('userNameDisplay').textContent = currentUser.displayName || 'User';

            db.collection('users').doc(currentUser.uid).get().then(doc => {
                if (doc.exists && doc.data().isAdmin) {
                    document.getElementById('adminBadge').style.display = 'inline-block';
                }
            });

            loadUserHistory();
            goToPage(1);
        })
        .catch(err => showPopup(err.message, true))
        .finally(() => showLoading(false));
};

window.logoutUser = function() {
    showLoading(true);
    auth.signOut()
        .then(() => {
            currentUser = null;
            selectedFrom = null;
            selectedTo = null;
            document.getElementById('authContainer').style.display = 'block';
            document.getElementById('appContainer').classList.remove('active');
            document.querySelectorAll('.method-card').forEach(c => c.classList.remove('selected'));
        })
        .catch(err => showPopup(err.message, true))
        .finally(() => showLoading(false));
};

// ===========================================
// 🧭 NAVIGATION FUNCTIONS
// ===========================================

window.goToPage = function(pageNumber) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active-page'));

    if (pageNumber === 1) document.getElementById('page1').classList.add('active-page');
    else if (pageNumber === 2) document.getElementById('page2').classList.add('active-page');
    else if (pageNumber === 3) document.getElementById('page3').classList.add('active-page');
    else if (pageNumber === 4) document.getElementById('page4').classList.add('active-page');
    else if (pageNumber === 5) {
        document.getElementById('page5').classList.add('active-page');
        document.getElementById('finalTrxId').value = document.getElementById('trxIdInput').value;
    }

    for (let i = 1; i <= 5; i++) {
        const step = document.getElementById(`step${i}`);
        if (step) {
            step.classList.remove('active', 'completed');
            if (i === pageNumber) step.classList.add('active');
            else if (i < pageNumber) step.classList.add('completed');
        }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.switchToHomePage = function(event) {
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    event.currentTarget.classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active-page'));
    document.getElementById('page1').classList.add('active-page');
};

window.switchToHistoryPage = function(event) {
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    event.currentTarget.classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active-page'));
    document.getElementById('historyPage').classList.add('active-page');
    if (currentUser) loadUserHistory();
};

window.switchToContactPage = function(event) {
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    event.currentTarget.classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active-page'));
    document.getElementById('contactPage').classList.add('active-page');
};

function showFastOverlay() {
    const overlay = document.getElementById('fastSentOverlay');
    const progress = document.getElementById('timerProgress');
    const countdownSpan = document.getElementById('countdownDisplay');
    const statusMessage = document.getElementById('statusMessage');
    const stepElements = [
        document.getElementById('timerStep1'),
        document.getElementById('timerStep2'),
        document.getElementById('timerStep3'),
        document.getElementById('timerStep4'),
        document.getElementById('timerStep5')
    ];

    overlay.classList.add('active');
    let countdown = 5;
    const circumference = 439.6;
    const statusMessages = [
        "Verifying transaction...",
        "Processing payment...",
        "Checking with bank...",
        "Almost done...",
        "Redirecting to form..."
    ];

    if (countdownInterval) clearInterval(countdownInterval);

    stepElements.forEach((step, i) => {
        if (step) {
            step.classList.remove('active', 'completed');
        }
    });
    if (stepElements[0]) stepElements[0].classList.add('active');

    countdownInterval = setInterval(() => {
        countdown--;
        countdownSpan.innerText = countdown;
        const progressPercent = (5 - countdown) / 5;
        progress.style.strokeDashoffset = circumference * (1 - progressPercent);

        if (countdown >= 1 && countdown <= 5) {
            const index = 5 - countdown;
            if (statusMessage) {
                statusMessage.innerHTML = `<i class="fas fa-spinner fa-pulse"></i> ${statusMessages[index]}`;
            }
            if (stepElements) {
                stepElements.forEach((step, i) => {
                    if (step) {
                        step.classList.remove('active', 'completed');
                        if (i < (5 - countdown)) {
                            step.classList.add('completed');
                        } else if (i === (5 - countdown)) {
                            step.classList.add('active');
                        }
                    }
                });
            }
        }

        if (countdown <= 0) {
            clearInterval(countdownInterval);
            overlay.classList.remove('active');
            goToPage(5);
        }
    }, 1000);
}

window.copyNumber = function() {
    const number = "01875076304";
    navigator.clipboard.writeText(number).then(() => {
        showPopup('✅ Number copied successfully!');
        const btn = document.getElementById('copyNumberBtn');
        if (btn) {
            const originalHTML = btn.innerHTML;
            btn.innerHTML = '<i class="fas fa-check"></i> Copied!';
            btn.style.background = '#4caf50';
            btn.style.color = 'white';
            setTimeout(() => {
                btn.innerHTML = originalHTML;
                btn.style.background = 'white';
                btn.style.color = '#667eea';
            }, 2000);
        }
    }).catch(() => showPopup('❌ Failed to copy', true));
};

// ===========================================
// 🚀 EVENT LISTENERS
// ===========================================

document.addEventListener('DOMContentLoaded', function() {
    const checkboxLine = document.getElementById('checkboxLine');
    const checkbox = document.getElementById('errorCheckbox');
    if (checkboxLine) {
        checkboxLine.addEventListener('click', function(e) {
            if (e.target !== checkbox && e.target !== checkboxLine.querySelector('label')) {
                checkbox.checked = !checkbox.checked;
                const changeEvent = new Event('change', { bubbles: true });
                checkbox.dispatchEvent(changeEvent);
            }
        });
    }

    const copyBtn = document.getElementById('copyNumberBtn');
    if (copyBtn) {
        const newCopyBtn = copyBtn.cloneNode(true);
        copyBtn.parentNode.replaceChild(newCopyBtn, copyBtn);
        newCopyBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            copyNumber();
            return false;
        });
    }

    document.getElementById('startTransferBtn').addEventListener('click', () => goToPage(2));

    document.querySelectorAll('#selectFromMethod .method-card').forEach(card => {
        card.addEventListener('click', function() {
            document.querySelectorAll('#selectFromMethod .method-card').forEach(c => c.classList.remove('selected'));
            this.classList.add('selected');
            selectedFrom = this.dataset.method;
        });
    });

    document.querySelectorAll('#selectToMethod .method-card').forEach(card => {
        card.addEventListener('click', function() {
            document.querySelectorAll('#selectToMethod .method-card').forEach(c => c.classList.remove('selected'));
            this.classList.add('selected');
            selectedTo = this.dataset.method;
        });
    });

    document.getElementById('nextToReceiverPage').addEventListener('click', () => {
        if (!selectedFrom) {
            showPopup('⚠️ Please select sender account', true);
            return;
        }
        goToPage(3);
    });

    document.getElementById('nextToPaymentPage').addEventListener('click', () => {
        if (!selectedTo) {
            showPopup('⚠️ Please select receiver account', true);
            return;
        }
        const fromMap = { bkash: 'bKash', rocket: 'Rocket', nagad: 'Nagad' };
        document.getElementById('selectedFromName').innerText = fromMap[selectedFrom] || 'bKash';
        goToPage(4);
    });

    document.getElementById('iHaveSentBtn').addEventListener('click', () => {
        const trxId = document.getElementById('trxIdInput').value;
        if (!trxId) {
            showPopup('⚠️ Please enter Transaction ID', true);
            return;
        }
        document.getElementById('finalTrxId').value = trxId;
        showFastOverlay();
    });

    document.getElementById('submitBtn').addEventListener('click', async function() {
        const form = document.getElementById('transactionForm');
        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }

        this.disabled = true;
        this.innerHTML = '<i class="fas fa-spinner fa-spin"></i> SUBMITTING...';

        const submitted = await submitTransaction();

        if (submitted) {
            showPopup('✅ Transaction submitted!');
            document.getElementById('senderName').value = '';
            document.getElementById('senderNumber').value = '';
            document.getElementById('amountSent').value = '';
            document.getElementById('receiverNumberField').value = '';
            document.getElementById('trxIdInput').value = '';
            document.getElementById('finalTrxId').value = '';
            document.getElementById('errorCheckbox').checked = false;
            document.querySelectorAll('.method-card').forEach(c => c.classList.remove('selected'));
            selectedFrom = null;
            selectedTo = null;
            loadUserHistory();
            setTimeout(() => {
                goToPage(1);
                document.querySelectorAll('.nav-item')[0].classList.add('active');
            }, 2000);
        }

        this.disabled = false;
        this.innerHTML = '<i class="fas fa-paper-plane"></i> SUBMIT';
    });

    auth.onAuthStateChanged(user => {
        if (user) {
            currentUser = user;
            document.getElementById('authContainer').style.display = 'none';
            document.getElementById('appContainer').classList.add('active');
            document.getElementById('userNameDisplay').textContent = user.displayName || 'User';
            loadUserHistory();
            goToPage(1);
        }
    });
});</script>