import { useState, useEffect } from "react";
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/solid";
import { useNavigate } from "react-router-dom";

function GoogleBind() {
    const navigate = useNavigate();
    const [showPassword, setShowPassword] = useState(false);
    const [pendingGoogleInfo, setPendingGoogleInfo] = useState(null);
    const [showBindForm, setShowBindForm] = useState(false);
    const [bindEmail, setBindEmail] = useState("");
    const [bindPassword, setBindPassword] = useState("");
    const [visible, setVisible] = useState(false);
    const [showAlert, setShowAlert] = useState(false);
    const [alertMsg, setAlertMsg] = useState("");

    useEffect(() => {
        const info = sessionStorage.getItem("pendingGoogleInfo");
        if (!info) navigate("/login");
        else setPendingGoogleInfo(JSON.parse(info));
    }, [navigate]);

    async function handleBindOriginal(e) {
        e.preventDefault();
        if (!bindEmail || !bindPassword) {
            setAlertMsg("請輸入原帳號 Email 與密碼");
            setShowAlert(true);
            setTimeout(() => setVisible(true), 50);
            setTimeout(() => setVisible(false), 800);
            setTimeout(() => {
                setShowAlert(false);
            }, 1000);
            return;
        }
        try {
            const res = await fetch("http://localhost:8000/auth.php", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "bind_google",
                    original_email: bindEmail,
                    password: bindPassword,
                    google_email: pendingGoogleInfo.email
                })
            });
            const data = await res.json();
            if (data.status === 1) {
                setAlertMsg("綁定成功！");
                sessionStorage.setItem("userEmail", pendingGoogleInfo.email);
                sessionStorage.removeItem("pendingGoogleInfo");
                setShowAlert(true);
                setTimeout(() => setVisible(true), 50);
                setTimeout(() => setVisible(false), 800);
                setTimeout(() => {
                    setShowAlert(false);
                    setShowBindForm(false);
                    navigate("/member");
                    window.location.reload();
                }, 1000);
            } else {
                setAlertMsg(data.message || "綁定失敗");
                setShowAlert(true);
                setTimeout(() => setVisible(true), 50);
                setTimeout(() => setVisible(false), 800);
                setTimeout(() => {
                    setShowAlert(false);
                    setShowBindForm(false);
                }, 1000);
            }
        } catch (err) {
            console.error("Bind error:", err);
            setAlertMsg("網路錯誤，請稍後再試");
        }
    }

    return (
        <div className='bg-[url(/backgrounds/login_background.png)] bg-cover bg-center h-screen w-screen flex justify-center overflow-auto items-center'>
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
            <div className='bg-[rgba(255,255,255,0.3)] min-h-[200px] min-w-[280px] max-w-[600px] w-[60%] sm:w-[70%] md:w-[80%] lg:w-[90%] px-4 py-6 sm:px-6 sm:py-8 md:px-8 md:py-10 gap-4 sm:gap-6 md:gap-8 text-white rounded-radius_10 flex flex-col items-center'>
                <h3 className="text-h6 md:text-h5 mb-4">綁定原有帳號</h3>
                <form id="registerForm" encType="multipart/form-data"
                    className='text-h8 sm:text-h8 md:text-h7 flex flex-col items-center max-w-[500px] w-full 
					gap-1 sm:gap-3 md:gap-5' onSubmit={handleBindOriginal}>
                    <div className="flex flex-col gap-0 w-full">
                        <label className="label-box">
                            <span className="whitespace-nowrap">原有 Email</span>
                            <input type="email" className="text-box" value={bindEmail} onChange={e => setBindEmail(e.target.value)} />
                        </label>
                    </div>
                    <div className="flex flex-col gap-0 w-full">
                        <label className="label-box relative">
                            <span className="whitespace-nowrap">密碼</span>
                            <input type={showPassword ? 'text' : 'password'} className="text-box pr-8" value={bindPassword} onChange={e => setBindPassword(e.target.value)} />
                            <button type="button" onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-brown hover:text-beige transition duration-300 ease-in-out">
                                {showPassword ? (<EyeSlashIcon className="w-5 h-5" />) : (<EyeIcon className="w-5 h-5" />)}
                            </button>
                        </label>
                    </div>
                    <button className="btn-login w-full mt-4">
                        綁定
                    </button>
                </form>
            </div>
        </div>
    );
}
export default GoogleBind;