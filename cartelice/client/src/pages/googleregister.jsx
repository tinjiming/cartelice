import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/solid";

function GoogleRegister() {
    const navigate = useNavigate();
    const [showPassword, setShowPassword] = useState(false);
    const [showPasswordConfirm, setShowPasswordConfirm] = useState(false);
    const [check, setCheck] = useState(false);
    const [errors, setErrors] = useState({});
    const [pendingGoogleInfo, setPendingGoogleInfo] = useState(null);
    const [registerName, setRegisterName] = useState("");
    const [registerEmail, setRegisterEmail] = useState("");
    const [registerBirthday, setRegisterBirthday] = useState("");
    const [registerTel, setRegisterTel] = useState("");
    const [registerPassword, setRegisterPassword] = useState("");
    const [registerPasswordConfirm, setRegisterPasswordConfirm] = useState("");
    const [previewSrc, setPreviewSrc] = useState(null);
    const [headphotoFile, setHeadphotoFile] = useState(null);
    const [visible, setVisible] = useState(false);
    const [showAlert, setShowAlert] = useState(false);
    const [alertMsg, setAlertMsg] = useState("");

    useEffect(() => {
        const info = sessionStorage.getItem("pendingGoogleInfo");
        if (!info) navigate("/login");
        else {
            const profile = JSON.parse(info);
            setPendingGoogleInfo(profile);
            setRegisterName(profile.name || "");
            setRegisterEmail(profile.email || "");
            setRegisterBirthday(profile.birthday || "");
            setRegisterTel(profile.phone || "");
            // console.log(profile);
        }
    }, [navigate]);

    async function handleGoogleRegister(e) {
        e.preventDefault();
        if (!pendingGoogleInfo) return;
        const errors = {};

        // 檢查
        if (!registerName) errors.account = "請輸入使用者名稱";

        if (!registerPassword) errors.password = "請輸入密碼";
        else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,12}$/.test(registerPassword))
            errors.password = "密碼需包含大寫、小寫英文及數字，8至12碼";

        if (!registerPasswordConfirm) errors.password_confirm = "請再次輸入密碼";
        else if (registerPassword && registerPasswordConfirm && registerPassword !== registerPasswordConfirm)
            errors.password_confirm = "密碼與確認密碼不相符";

        if (!registerTel) errors.phone = "請輸入手機號碼";
        else if (!/^09\d{8}$/.test(registerTel)) errors.phone = "手機號碼需為09開頭，共10碼";

        if (!registerBirthday) errors.birthday = "請輸入生日";

        if (Object.keys(errors).length > 0) {
            setErrors(errors);
            return;
        }

        const formData = new FormData();
        formData.append('action', 'google_register');
        formData.append("email", registerEmail || pendingGoogleInfo.email);
        formData.append("password", registerPassword);
        formData.append("account", registerName || pendingGoogleInfo.name);
        formData.append("phone", registerTel || pendingGoogleInfo.phone);
        formData.append("birthday", registerBirthday || pendingGoogleInfo.birthday || "");
        if (headphotoFile) formData.append('headphoto', headphotoFile);
        
        

        fetch(`http://localhost:8000/auth.php`, {
            method: 'POST',
            body: formData,
            credentials: 'include'
        }).then(async (r) => {
            const text = await r.text();
            let data = null;
            try {
                data = JSON.parse(text);
            } catch (err) {
                const first = text.indexOf('{');
                const last = text.lastIndexOf('}');
                if (first !== -1 && last !== -1 && last > first) {
                    try { data = JSON.parse(text.slice(first, last + 1)); } catch (e2) { data = null; }
                }
            }

            if (!data) return console.error('Register response (non-json):', text);

            if (data.status === 1) {
                setAlertMsg("註冊成功！");
                sessionStorage.setItem("userEmail", pendingGoogleInfo.email);
                sessionStorage.removeItem("pendingGoogleInfo");
                setShowAlert(true);
                setTimeout(() => setVisible(true), 50);
                setTimeout(() => setVisible(false), 800);
                setTimeout(() => {
                    setShowAlert(false);
                    navigate("/member");
                    window.location.reload();
                }, 1000);
            } else {
                setAlertMsg("註冊失敗！" + data.message);
                setShowAlert(true);
                setTimeout(() => setVisible(true), 50);
                setTimeout(() => setVisible(false), 800);
                setTimeout(() => {
                    setShowAlert(false);
                }, 1000);
            }
        }).catch((err) => console.error('Register fetch error:', err));
    }

    const handlePhotoChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (evt) => {
                setPreviewSrc(evt.target.result);
            };
            reader.readAsDataURL(file);
            setHeadphotoFile(file);
        }
    };

    // 改變輸入內容的同時檢查輸入格式
    const handleChange = (e) => {
        const { name, value } = e.target;
        switch (name) {
            case "account":
                setRegisterName(value);
                break;
            case "password":
                setRegisterPassword(value);
                break;
            case "password_confirm":
                setRegisterPasswordConfirm(value);
                break;
            case "phone":
                setRegisterTel(value);
                break;
            case "birthday":
                setRegisterBirthday(value);
                break;
            case "check":
                setCheck(e.target.checked);
                break;
            default:
                break;
        }

        if (name === "password") {
            validateField("password_confirm", registerPasswordConfirm);
        }

        validateField(name, value);
    };

    // 隨時檢查格式
    const validateField = (name, value) => {
        let error = "";
        switch (name) {
            case "account":
                if (!value) {
                    error = "請輸入使用者名稱";
                }
                break;

            case "password":
                if (!value) {
                    error = "請輸入密碼";
                } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,12}$/.test(value)) {
                    error = "密碼需包含大寫、小寫英文及數字，8至12碼";
                }
                break;

            case "password_confirm":
                if (!value) {
                    error = "請再次輸入密碼";
                } else if (value !== registerPassword) {
                    error = "密碼與確認密碼不相符";
                }
                break;

            case "phone":
                if (!value) {
                    error = "請輸入手機號碼";
                } else if (!/^09\d{8}$/.test(value)) {
                    error = "手機號碼需為09開頭，共10碼";
                }
                break;

            case "birthday":
                if (!value) {
                    error = "請輸入生日";
                }
                break;

            case "check":
                if (!value) {
                    error = "請閱讀條款內容後，勾選同意";
                }
                break;

            default:
                break;
        }

        setErrors((prev) => ({
            ...prev,
            [name]: error,
        }));
    }

    const isFormValid = () => {
        return (
            registerEmail &&
            registerName &&
            registerPassword &&
            registerPasswordConfirm &&
            registerTel &&
            registerBirthday &&
            check &&
            Object.values(errors).every((e) => !e)
        );
    };

    return (
        <div className='bg-[url(/backgrounds/member_bg.png)] bg-cover bg-center h-screen w-screen flex justify-center items-center overflow-auto'>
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
                <h3 className="text-h6 md:text-h5 mb-4">請將會員資料填寫完整</h3>
                <form id="registerForm" encType="multipart/form-data"
                    className='text-h8 sm:text-h8 md:text-h7 flex flex-col items-center max-w-[500px] w-full 
					gap-1 sm:gap-3 md:gap-5' onSubmit={handleGoogleRegister} noValidate>
                    {/* 大頭照 */}
                    <label className='flex flex-col items-center justify-center w-full gap-1 mb-2 sm:mb-0'>
                        <img id="preview" className='max-w-[100px] max-h-[100px] sm:max-w-[150px] sm:max-h-[150px] rounded-full mb-2' src={previewSrc || '/icons/headphoto.png'} />
                        <span className='btn-login sm:w-[150px] w-full'>上傳照片</span>
                        <input type="file" name="headphoto" accept="image/*" id="headphoto" className='hidden' onChange={handlePhotoChange} />
                    </label>
                    {/* 信箱 */}
                    <div className="flex flex-col gap-0 w-full">
                        <label className='label-box flex-1'>
                            <span className="whitespace-nowrap">信箱</span>
                            <input type="email" name="email" value={registerEmail} required readOnly
                                className={`text-box text-gray-400`} />
                        </label>
                        <span className="text-red-500 text-p text-end h-[8px]">{errors.email || '\u00A0'}</span>
                    </div>
                    {/* 使用者資料 */}
                    <div className="flex flex-col gap-0 w-full">
                        <label className='label-box'>
                            <span className="whitespace-nowrap">用戶名</span>
                            <input type="text" name="account" value={registerName} onChange={handleChange}
                                required className={`text-box ${errors.account ? 'border-red-500' : 'border-beige'}`} />
                        </label>
                        <span className="text-red-500 text-p text-end h-[8px]">{errors.account || '\u00A0'}</span>
                    </div>
                    {/* 生日 */}
                    <div className="flex flex-col gap-0 w-full">
                        <label className='label-box'>
                            <span className="whitespace-nowrap">生日</span>
                            <input type="date" name='birthday' required className={`text-box ${registerBirthday ? 'text-black' : 'text-beige'} ${errors.birthday ? 'border-red-500' : 'border-beige'}`}
                                value={registerBirthday || ''} onChange={handleChange} />
                        </label>
                        <span className="text-red-500 text-p text-end h-[8px]">{errors.birthday || '\u00A0'}</span>
                    </div>
                    {/* 手機號碼 */}
                    <div className="flex flex-col gap-0 w-full">
                        <label className='label-box'>
                            <span className="whitespace-nowrap">手機號碼</span>
                            <input type="tel" name="phone" value={registerTel} onChange={handleChange} className={`text-box ${errors.phone ? 'border-red-500' : 'border-beige'}`}
                                placeholder="09XXXXXXXX" />
                        </label>
                        <span className="text-red-500 text-p text-end h-[8px]">{errors.phone || '\u00A0'}</span>
                    </div>
                    {/* 密碼 */}
                    <div className="flex flex-col gap-0 w-full">
                        <label className='label-box relative'>
                            <span className="whitespace-nowrap">密碼</span>
                            <input type={showPassword ? 'text' : 'password'} name="password" value={registerPassword} onChange={handleChange} required
                                className={`text-box pr-8  ${errors.password ? 'border-red-500' : 'border-beige'}`}
                                placeholder='請填寫大小寫英數字8-12碼' />
                            <button type="button" onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-brown hover:text-beige transition duration-300 ease-in-out">
                                {showPassword ? (<EyeSlashIcon className="w-5 h-5" />) : (<EyeIcon className="w-5 h-5" />)}
                            </button>
                        </label>
                        <span className="text-red-500 text-p text-end h-[8px]">{errors.password || '\u00A0'}</span>
                    </div>
                    {/* 確認密碼 */}
                    <div className="flex flex-col gap-0 w-full">
                        <label className='label-box relative'>
                            <span className="whitespace-nowrap">確認密碼</span>
                            <input type={showPasswordConfirm ? 'text' : 'password'} name="password_confirm" value={registerPasswordConfirm} onChange={handleChange} required
                                className={`text-box pr-8 ${errors.password_confirm ? 'border-red-500' : 'border-beige'}`}
                                placeholder='請填寫與上方相同密碼' />
                            <button type="button" onClick={() => setShowPasswordConfirm(!showPasswordConfirm)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-brown hover:text-beige transition duration-300 ease-in-out">
                                {showPasswordConfirm ? (<EyeSlashIcon className="w-5 h-5" />) : (<EyeIcon className="w-5 h-5" />)}
                            </button>
                        </label>
                        <span className="text-red-500 text-p text-end h-[8px]">{errors.password_confirm || '\u00A0'}</span>
                    </div>
                    {/* checkbox */}
                    <div className="flex flex-col gap-0 w-full items-center">
                        <label className='flex w-fit justify-center items-center gap-2'>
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
                    {/* 註冊btn */}
                    <button type="submit" onClick={handleGoogleRegister} disabled={!isFormValid()}
                        className={`btn-login w-full ${!isFormValid() ? 'bg-cant_use cursor-not-allowed' : 'bg-michelin'}`}>註冊</button>
                </form>
            </div>
        </div>
    );
}
export default GoogleRegister;