const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion, delay } = require("@whiskeysockets/baileys");
const express = require('express');
const pino = require("pino");
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

// إعدادات الموقع (الواجهة)
app.use(express.static(path.join(__dirname)));
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// وظيفة تشغيل البوت والربط
async function startWizzySovereign() {
    const { state, saveCreds } = await useMultiFileAuthState('wizzy_session');
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false,
        logger: pino({ level: "fatal" }),
        browser: ["Wizzy Sovereign", "Chrome", "20.0.04"]
    });

    // API لتوليد كود الربط من الموقع
    app.get('/pair', async (req, res) => {
        let phoneNumber = req.query.number;
        if (!phoneNumber) return res.status(400).json({ error: "الرقم مطلوب" });
        phoneNumber = phoneNumber.replace(/[^0-9]/g, "");

        try {
            if (!sock.authState.creds.registered) {
                await delay(5000); // تأخير لاستقرار الاتصال
                let code = await sock.requestPairingCode(phoneNumber);
                code = code?.match(/.{1,4}/g)?.join("-") || code;
                res.json({ code: code });
            } else {
                res.json({ code: "متصل بالفعل" });
            }
        } catch (error) {
            res.status(500).json({ error: "فشل توليد الكود" });
        }
    });

    sock.ev.on('creds.update', saveCreds);

    // نظام الردود التلقائية والخدمات
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0];
        if (!msg.message || msg.key.fromMe) return;

        const sender = msg.key.remoteJid;
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text || "";

        if (text === 'سلام') {
            await sock.sendMessage(sender, { text: 'وعليكم السلام يا ملك! 👑 كيف يمكن لـ Wizzy Sovereign خدمتك؟' });
        }

        if (text === 'الخدمات') {
            const sections = [{
                title: "🔱 خدمات الإمبراطورية",
                rows: [
                    {title: "تحميل تيك توك", rowId: "1", description: "جودة HD بدون علامة مائية"},
                    {title: "تحميل MP3", rowId: "2", description: "استخراج الصوت فقط"},
                    {title: "الدعم الفني", rowId: "3", description: "تواصل مع الإمبراطور ويزي"}
                ]
            }];
            await sock.sendMessage(sender, {
                text: "أهلاً بك في Wizzy Sovereign. يرجى اختيار الخدمة:",
                footer: "Wizzy Sovereign System © 2026",
                title: "🔱 القائمة الرئيسية",
                buttonText: "فتح القائمة",
                sections
            });
        }
    });

    sock.ev.on('connection.update', (update) => {
        const { connection } = update;
        if (connection === 'open') console.log("✅ القلعة متصلة الآن!");
        if (connection === 'close') startWizzySovereign();
    });
}

app.listen(port, () => {
    console.log(`🔱 الموقع يعمل على المنفذ: ${port}`);
    startWizzySovereign();
});
