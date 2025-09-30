import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/solid";

function ForgetPassword() {
    const navigate = useNavigate();
    const [showPassword, setShowPassword] = useState(false);
    const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
    const [email, setEmail] = useState("");
    const [errors, setErrors] = useState({});
    const [resultMsg, setResultMsg] = useState("");
    const [resultMsgType, setResultMsgType] = useState("");
    const [showVerifyInput, setShowVerifyInput] = useState(false);
    const [verifyCode, setVerifyCode] = useState(["", "", "", "", "", ""]);
    const [verifyMsg, setVerifyMsg] = useState("");
    const [showAlert, setShowAlert] = useState(false);
    const [alertMsg, setAlertMsg] = useState("");
    const [verified, setVerified] = useState(false);
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [resetMsg, setResetMsg] = useState("");
    const [visible, setVisible] = useState(false);

    /** 送驗證信 */
    const handleSendVerification = async () => {
        if (!email) {
            setResultMsg("請先輸入 Email");
            setResultMsgType("error");
            return;
        }
        setResultMsg("正在寄送驗證信...");
        setResultMsgType("");

        try {
            const formData = new FormData();
            formData.append("action", "forget_email_verification");
            formData.append("email", email);

            const response = await fetch("http://localhost:8000/auth.php", {
                method: "POST",
                body: formData,
                credentials: "include",
            });

            const text = await response.text();
            let data;
            try {
                data = JSON.parse(text);
            } catch {
                setResultMsg(text || "伺服器回應無法解析");
                setResultMsgType("error");
                return;
            }

            if (data.status === 1) {
                setResultMsg("驗證信已寄出，請至信箱收信");
                setResultMsgType("success");
                setShowVerifyInput(true);
            } else {
                if (data.message && data.message.includes('Email')) {
                    setResultMsg(data.message);
                    setResultMsgType("error");
                } else {
                    setResultMsg(`${data.status} 寄送失敗`);
                }
            }
        } catch (err) {
            console.error("Email verify fetch error:", err);
            setResultMsg("網路錯誤，請稍後再試");
            setResultMsgType("error");
        }
    };

    /** 驗證碼輸入 */
    const handleCodeChange = (index, value) => {
        if (!/^\d*$/.test(value)) return;
        const code = [...verifyCode];
        code[index] = value.slice(-1);
        setVerifyCode(code);

        if (value && index < 5) {
            const nextInput = document.getElementById(`code-${index + 1}`);
            if (nextInput) nextInput.focus();
        }
    };

    /** 驗證碼送出 */
    const handleVerifyCode = async () => {
        const code = verifyCode.join("");
        if (code.length !== 6) {
            setVerifyMsg("請輸入完整 6 位數驗證碼");
            return;
        }

        try {
            const formData = new FormData();
            formData.append("action", "verify_code");
            formData.append("email", email);
            formData.append("verify_code", code);

            const response = await fetch("http://localhost:8000/auth.php", {
                method: "POST",
                body: formData,
                credentials: "include",
            });

            const data = await response.json();
            if (data.status === 1) {
                setVerifyMsg("驗證成功");
                setResultMsgType("success");
                setVerified(true);
                setShowVerifyInput(false);
                setShowAlert(true);
                setAlertMsg("Email驗證成功！請重設密碼！");
                setTimeout(() => setVisible(true), 50);
                setTimeout(() => setVisible(false), 800);
                setTimeout(() => setShowAlert(false), 1000);
            } else {
                setVerifyMsg(data.message || "驗證失敗");
            }
        } catch {
            setVerifyMsg("網路錯誤，請稍後再試");
        }
    };

    /** 重設密碼 */
    const handleResetPassword = async () => {
        if (!newPassword || !confirmPassword) {
            setAlertMsg("請輸入新密碼與確認密碼");
            setShowAlert(true);
            setTimeout(() => setVisible(true), 50);
            setTimeout(() => setShowAlert(false), 1000);
            setTimeout(() => setVisible(false), 800);
            return;
        }
        if (newPassword !== confirmPassword) {
            setAlertMsg("兩次輸入的密碼不一致");
            setShowAlert(true);
            setTimeout(() => setVisible(true), 50);
            setTimeout(() => setVisible(false), 800);
            setTimeout(() => setShowAlert(false), 1000);
            return;
        }

        try {
            const formData = new FormData();
            formData.append("action", "reset_password");
            formData.append("email", email);
            formData.append("new_password", newPassword);

            const response = await fetch("http://localhost:8000/auth.php", {
                method: "POST",
                body: formData,
                credentials: "include",
            });

            const data = await response.json();
            if (data.status === 1) {
                setResetMsg("密碼重設成功");
                setTimeout(() => navigate("/login"), 800);
            } else {
                setResetMsg(data.message || "密碼重設失敗");
            }
        } catch {
            setResetMsg("網路錯誤，請稍後再試");
        }
    };

    // 即時輸入檢查
    const handleChange = (e) => {
        const { name, value } = e.target;
        switch (name) {
            case "email":
                setEmail(value);
                break;
            case "newPassword":
                setNewPassword(value);
                break;
            case "confirmPassword":
                setConfirmPassword(value);
                break;
            default:
                break;
        }

        if (name === "newPassword") {
            validateField("confirmPassword", confirmPassword);
        }

        validateField(name, value);
    };

    // 檢查格式
    const validateField = (name, value) => {
        let error = "";

        switch (name) {
            case "email":
                if (!value) {
                    error = "請輸入 Email";
                } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                    error = "Email格式錯誤！";
                }
                break;

            case "newPassword":
                if (!value) {
                    error = "請輸入密碼";
                } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,12}$/.test(value)) {
                    error = "密碼需包含大寫、小寫英文及數字，8至12碼";
                }
                break;

            case "confirmPassword":
                if (!value) {
                    error = "請再次輸入密碼";
                } else if (value !== newPassword) {
                    error = "密碼與確認密碼不相符";
                }
                break;

            default:
                break;
        }

        setErrors((prev) => ({
            ...prev,
            [name]: error,
        }));
    };

    return (
        <div className="bg-[url(/backgrounds/login_background.png)] bg-cover bg-center h-screen w-screen flex justify-center overflow-auto items-center">
            {/* alert */}
            {showAlert && (
                <div className="fixed inset-0 flex items-center justify-center z-40">
                    <div className="absolute inset-0 bg-black bg-opacity-50">
                        <div className={`fixed left-1/2 -translate-x-1/2 text-center bg-brown text-white px-10 py-4 rounded-b shadow-lg z-50 transition-transform duration-500 ease-in-out
                            ${visible ? 'translate-y-0' : '-translate-y-full'}`} style={{ top: `calc(var(--header-height)` }}>
                            {alertMsg}
                        </div>
                    </div>
                </div>
            )}
            <div className="bg-[rgba(255,255,255,0.3)] pt- min-h-[200px] min-w-[280px] max-w-[600px] w-[60%] sm:w-[70%] md:w-[80%] lg:w-[90%] px-4 py-6 sm:px-6 sm:py-8 md:px-8 md:py-10 gap-4 sm:gap-6 md:gap-8 text-white rounded-radius_10 flex flex-col justify-center items-center">
                <h5 className="text-h7 sm:text-h6 md:text-h5 mb-4">忘記密碼</h5>
                {/* Email驗證 */}
                {!verified && (
                    <div className="flex flex-col gap-[10px] w-full text-h7 md:text-h6">
                        <div className="flex flex-col gap-0 w-full">
                            <div className="flex gap-2 w-full">
                                <div className="flex flex-col gap-0 w-full">
                                    <label className="label-box flex-1">
                                        <span className="whitespace-nowrap">信箱</span>
                                        <input type="email" name="email" value={email} onChange={handleChange}
                                            placeholder="請輸入Email" required className={`text-box ${errors.email ? 'border-red-500' : 'border-beige'}`} />
                                    </label>
                                    <span className="text-red-500 text-p text-end h-[8px]">{errors.email || "\u00A0"}</span>
                                </div>
                                <button type="button" className="btn-login flex-none w-[80px] sm:w-[120px]" onClick={handleSendVerification}>寄送驗證信</button>
                            </div>
                            <span className={`text-end text-p ${resultMsgType === 'error' ? "text-red-500" : "text-beige"}`}>{resultMsg}</span>
                        </div>
                        {/* 驗證碼輸入 */}
                        {showVerifyInput && (
                            <div className="flex flex-col gap-2 w-full text-h7 md:text-h6">
                                <div className="flex gap-2 justify-end items-center">
                                    <div className="flex gap-1 sm:gap-2 justify-end items-center">
                                        {verifyCode.map((digit, i) => (
                                            <input key={i} id={`code-${i}`} type="text" maxLength={1} value={digit}
                                                onChange={(e) => handleCodeChange(i, e.target.value)}
                                                className="w-4 sm:w-5 h-fit text-center border rounded-md text-black" />
                                        ))}
                                    </div>
                                </div>
                                <span className="text-beige text-end text-p">{verifyMsg}</span>
                                <button type="button" className="btn-login w-full" onClick={handleVerifyCode}>驗證</button>
                            </div>
                        )}
                    </div>
                )}
                {/* 重設密碼 */}
                {verified && (
                    <div className="flex flex-col gap-4 w-full text-h7 md:text-h6">
                        {/* 輸入新密碼 */}
                        <div className="flex flex-col gap-0 w-full">
                            <label className="label-box relative">
                                <span className="whitespace-nowrap">新密碼</span>
                                <input type={showPassword ? "text" : "password"} name="newPassword"
                                    value={newPassword} onChange={handleChange} placeholder="請輸入新密碼"
                                    className={`text-box pr-8 ${errors.newPassword ? 'border-red-500' : 'border-beige'}`} />
                                <button type="button" onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-brown hover:text-beige transition duration-300 ease-in-out">
                                    {showPassword ? (<EyeSlashIcon className="w-5 h-5" />) : (<EyeIcon className="w-5 h-5" />)}
                                </button>
                            </label>
                            <span className="text-red-500 text-p text-end h-[8px]">{errors.newPassword || '\u00A0'}</span>
                        </div>
                        {/* 確認密碼 */}
                        <div className="flex flex-col gap-0 w-full">
                            <label className="label-box relative">
                                <span className="whitespace-nowrap">確認密碼</span>
                                <input type={showPasswordConfirm ? "text" : "password"} name="confirmPassword"
                                    value={confirmPassword} onChange={handleChange} placeholder="請再次輸入新密碼"
                                    className={`text-box pr-8 ${errors.confirmPassword ? 'border-red-500' : 'border-beige'}`} />
                                <button type="button" onClick={() => setShowPasswordConfirm(!showPasswordConfirm)}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-brown hover:text-beige transition duration-300 ease-in-out">
                                    {showPasswordConfirm ? (<EyeSlashIcon className="w-5 h-5" />) : (<EyeIcon className="w-5 h-5" />)}
                                </button>
                            </label>
                            <span className="text-red-500 text-p text-end h-[8px]">{errors.confirmPassword || '\u00A0'}</span>
                        </div>
                        <button type="button" onClick={handleResetPassword}
                            className={`btn-login w-full 
                            ${!newPassword || !confirmPassword || errors.newPassword || errors.confirmPassword ? 'bg-cant_use cursor-not-allowed' : 'bg-michelin'}`}>確認</button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default ForgetPassword;