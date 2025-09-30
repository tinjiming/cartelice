import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

function GoogleChoice() {
    const navigate = useNavigate();
    const [check, setCheck] = useState(false);
    const [errors, setErrors] = useState({});
    const [pendingGoogleInfo, setPendingGoogleInfo] = useState(null);
    const [registerEmail, setRegisterEmail] = useState("");
    const [visible, setVisible] = useState(false);
    const [showAlert, setShowAlert] = useState(false);
    const [alertMsg, setAlertMsg] = useState("");

    useEffect(() => {
        const info = sessionStorage.getItem("pendingGoogleInfo");
        if (!info) navigate("/login");
        else {
            const profile = JSON.parse(info);
            setPendingGoogleInfo(profile);
            setRegisterEmail(profile.email || "");
        }
    }, [navigate]);

    const validateField = (name, value) => {
        setErrors(prev => ({
            ...prev,
            [name]: name === "check" && !value ? "請閱讀條款內容後，勾選同意" : ""
        }));
    };

    const bindChecked = () => {
        return (
            check &&
            Object.values(errors).every((e) => !e)
        );
    }

    const proceedBind = () => navigate("/login/googlebind");
    
    const proceedRegister = () => {
        if (!pendingGoogleInfo) return;
        const formData = new FormData();
        formData.append('action', 'google_choice');
        formData.append("email", registerEmail || pendingGoogleInfo.email);

        fetch(`http://localhost:8000/auth.php`, {
            method: 'POST',
            body: formData,
            credentials: 'include'
        }).then(res => res.json())
            .then(data => {
                if (data.status === 1) {
                    sessionStorage.setItem("pendingGoogleInfo", JSON.stringify(pendingGoogleInfo));
                    navigate("/login/googleregister");
                } else if (data.status === 2) {
                    setAlertMsg("原帳號為此Google Email，請綁定原有帳號");
                    setShowAlert(true);
                    setTimeout(() => setVisible(true), 50);
                    setTimeout(() => setVisible(false), 800);
                    setTimeout(() => {
                        setShowAlert(false);
                        navigate("/login/googlebind");
                    }, 1000);
                } else {
                    setAlertMsg("失敗: " + data.message);
                }
            })
            .catch(err => console.error('Register fetch error:', err));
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
                <h3 className="text-h6 md:text-h5">要綁定Cartélice帳號嗎？</h3>
                <div className="flex flex-col gap-4 justify-center text-center mt-4">
                    <span className="text-h7 md:text-h6">Google登入成功！</span>
                    <span className="text-h7 md:text-h6">如果您已經有帳號，選擇綁定帳號，您可將察看帳號相關歷史紀錄</span>
                    <span className="text-h7 md:text-h6">若選擇不綁定，系統將為您自動註冊一組新的帳號</span>
                    {/* checkbox */}
                    <div className="flex flex-col gap-0 w-full items-center">
                        <label className='flex w-fit justify-center items-center gap-2 text-h7 md:text-h6'>
                            <input type="checkbox" name="check" required className='transition duration-300 ease-in-out' checked={check}
                                onChange={(e) => { setCheck(e.target.checked); validateField('check', e.target.checked); }} />
                            <span>
                                同意
                                <a href="/userTerms" target="_blank" className="link">使用條款</a>
                                及
                                <a href="/privacyTerms" target="_blank" className="link">隱私條款</a>
                            </span>
                        </label>
                        <span className="text-red-500 text-p text-end h-[8px]">{errors.check || '\u00A0'}</span>
                    </div>
                    <button
                        disabled={!bindChecked()}
                        className={`btn-login text-h7 md:text-h6 ${!bindChecked() ? 'bg-cant_use cursor-not-allowed hover:bg-cant_use' : 'bg-michelin'}`}
                        onClick={proceedRegister}
                    >
                        不綁定，直接註冊
                    </button>
                    <button
                        disabled={!bindChecked()}
                        className={`btn-login text-h7 md:text-h6 bg-transparent hover:text-michelin hover:bg-transparent ${!bindChecked() ? 'cursor-not-allowed hover:text-white' : ' '}`}
                        onClick={proceedBind}
                    >
                        綁定原有帳號
                    </button>
                </div>
            </div>
        </div>
    );
}
export default GoogleChoice;