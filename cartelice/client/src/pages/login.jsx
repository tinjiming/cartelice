import { useState, useEffect } from "react";
import { EyeIcon, EyeSlashIcon } from "@heroicons/react/24/solid";
import { useNavigate, useLocation } from "react-router-dom";
import { useGoogleLogin } from '@react-oauth/google';

function Login() {
    const navigate = useNavigate();
    const location = useLocation();
    const [showPassword, setShowPassword] = useState(false);
    const [user, setUser] = useState("");
    const [pass, setPass] = useState("");
    const [error, setError] = useState("");
    const [rlt, setRlt] = useState("");
    const [msg, setMsg] = useState("");
    const [pendingGoogleInfo, setPendingGoogleInfo] = useState(null);
    const [showBindChoiceModal, setShowBindChoiceModal] = useState(false);
    const [showBindForm, setShowBindForm] = useState(false);
    const [showRegisterForm, setShowRegisterForm] = useState(false);

    useEffect(() => {
        const role = sessionStorage.getItem("role");
        if (role) {
            navigate("/", { replace: true });
            return;
        }
        const params = new URLSearchParams(location.search);
        if (params.get("reset") === "true") {
            sessionStorage.removeItem("pendingGoogleInfo");
            setPendingGoogleInfo(null);
            setShowBindChoiceModal(false);
            setShowBindForm(false);
            setShowRegisterForm(false);
        }
    }, [location]);

    const handleInputChange = (e, type) => {
        switch (type) {
            case "user":
                setError("");
                setUser(e.target.value);
                if (e.target.value === "") {
                    setError("Username has left blank");
                }
                break;
            case "pass":
                setError("");
                setPass(e.target.value);
                if (e.target.value === "") {
                    setError("Password has left blank");
                }
                break;
            default:
        }
    }

    async function loginSubmit() {
        setError("");
        setMsg("");
        if (user === "" || pass === "") {
            setError("All field are required!");
            return;
        }

        const form = new FormData();
        form.append('action', 'login');
        form.append('email', user);
        form.append('password', pass);

        const url = 'http://localhost:8000/auth.php';

        try {
            const res = await fetch(url, {
                method: 'POST',
                mode: 'cors',
                credentials: 'include',
                body: form
            });

            if (!res.ok) {
                const txt = await res.text().catch(() => '');
                throw new Error(`HTTP ${res.status} ${res.statusText} - ${txt}`);
            }
            const data = await res.json();

            if (data === null) {
                throw new Error('Invalid JSON response');
            }

            if (data.status === 1 || data.status === '1') {
                setMsg(data.message || '登入成功');
                sessionStorage.setItem("userEmail", user);
                sessionStorage.setItem("photoData", data.photo_data);
                sessionStorage.setItem("username", data.username);
                sessionStorage.setItem("photoType", data.photo_type || "image/png");
                sessionStorage.setItem("role", data.role || "user");
                sessionStorage.removeItem("pendingGoogleInfo");

                setTimeout(() => {
                    if (data.role === "admin") {
                        navigate("/restaurantaddform");
                    } else if (data.role === "restaurant") {
                        navigate("/restaurantbackstage");
                    } else {
                        navigate("/");
                        window.location.reload();
                    }
                }, 800);
            } else if (data.status === 0 || data.status === '0') {
                setRlt('登入失敗，帳號或密碼輸入錯誤！');
            } else {
                console.log(data.error || data.message || '伺服器回傳未知結果');
                setError('登入失敗，伺服器回傳未知結果');
            }
        } catch (err) {
            console.warn('Login fetch failed:', err);
            if (user === 'test' && pass === '1234') {
                setMsg('本機測試登入成功');
            } else {
                setError('連線失敗');
            }
        }
    }

    const googleLogin = useGoogleLogin({
        scope: "openid email profile",
        onSuccess: async (tokenResponse) => {
            try {
                const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
                    headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
                });
                const profile = await res.json();

                let fullProfile = {
                    ...profile,
                    birthday: null,
                    phone: null,
                };

                try {
                    const peopleRes = await fetch(
                        "https://people.googleapis.com/v1/people/me?personFields=birthdays,phoneNumbers",
                        { headers: { Authorization: `Bearer ${tokenResponse.access_token}` } }
                    );
                    const peopleData = await peopleRes.json();
                    const bdEntry = peopleData.birthdays?.find(b => b.date);
                    const bd = bdEntry?.date;
                    fullProfile.birthday = bd
                        ? `${bd.year || '0000'}-${String(bd.month).padStart(2, '0')}-${String(bd.day).padStart(2, '0')}`
                        : null;

                    fullProfile.phone = peopleData.phoneNumbers?.[0]?.value || null;
                } catch (err) {
                    console.warn("無法存取生日或電話", err);
                }
                // console.log("完整 Google Profile:", fullProfile);
                const checkRes = await fetch("http://localhost:8000/auth.php", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        action: "google_login",
                        email: fullProfile.email,
                        name: fullProfile.name,
                        birthday: fullProfile.birthday,
                        phone: fullProfile.phone,
                        photo_data: fullProfile.picture || "",
                        role: fullProfile.role
                    }),
                });
                const result = await checkRes.json();
                // console.log("Google login check result:", result);
                if (result.needBind === true) {
                    sessionStorage.setItem("pendingGoogleInfo", JSON.stringify(fullProfile));
                    navigate('/login/googlechoice');
                } else {
                    sessionStorage.setItem("userEmail", fullProfile.email);
                    sessionStorage.setItem("role", result.role || "user");
                    sessionStorage.removeItem("pendingGoogleInfo");
                    navigate("/");
                    window.location.reload();
                }
            } catch (err) {
                console.log("Google Login Error:", err);
            }
        },
        onError: () => console.log("Login Failed"),
    });

    return (
        <div className='bg-[url(/backgrounds/login_background.png)] bg-cover bg-center h-screen w-screen flex justify-center overflow-auto items-center'>
            <div className='bg-[rgba(255,255,255,0.3)] min-h-[200px] min-w-[280px] max-w-[600px] w-[60%] sm:w-[70%] md:w-[80%] lg:w-[90%] px-4 py-6 sm:px-6 sm:py-8 md:px-8 md:py-10 gap-4 sm:gap-6 md:gap-8 text-white rounded-radius_10 flex flex-col items-center'>
                <h5
                    className='text-h7 sm:text-h6 md:text-h5 mb-4'
                    style={{ color: rlt !== "" ? 'red' : 'white' }}
                >
                    {rlt !== "" ? rlt : "歡迎，請輸入以下資料登入"}
                </h5>
                <form onSubmit={(e) => { e.preventDefault(); loginSubmit(); }} className='flex flex-col items-center max-w-[500px] w-full gap-3 sm:gap-4 md:gap-5 lg:gap-6 text-h8 sm:text-h8 md:text-h7'>
                    <label className='label-box'>
                        <span className="whitespace-nowrap">帳號</span>
                        <input type="text" value={user} onChange={(e) => handleInputChange(e, "user")}
                            name="account" required className='text-box' />
                    </label>
                    <label className='label-box relative'>
                        <span className="whitespace-nowrap">密碼</span>
                        <input type={showPassword ? 'text' : 'password'} name="password" value={pass}
                            onChange={(e) => handleInputChange(e, "pass")} required className='text-box pr-8' />
                        <button type="button" onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-brown hover:text-beige transition duration-300 ease-in-out" aria-label="切換密碼可見">
                            {showPassword ? <EyeSlashIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                        </button>
                    </label>
                    <button type="submit" className='btn-login w-full'>登入</button>
                    <div className="flex flex-col w-full gap-1 sm:gap-2 items-end">
                        <button type="button" className="btn-login w-full" onClick={() => navigate("/register")}>註冊</button>
                        <button type="button" className="w-fit text-p sm:text-h8 text-deep_brown hover:text-board_l transition duration-300 ease-in-out"
                            onClick={() => navigate("/forget")}>忘記密碼？</button>
                    </div>
                    <div className="flex items-start w-full">
                        <button type="button" onClick={() => googleLogin()}
                            className="w-full bg-white text-black px-5 pt-2 pb-1 md:w-fit rounded-lg hover:opacity-70 transition duration-300 ease-in-out flex items-center justify-center">
                            <img src="https://cdn.usbrandcolors.com/images/logos/google-logo.svg" alt="Google logo"
                                className="w-16 h-5 sm:w-[84px] sm:h-[30px] pr-1" />登入/註冊
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default Login;
