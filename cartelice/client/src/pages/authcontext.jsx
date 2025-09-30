import { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [isLogin, setIsLogin] = useState(false);

    useEffect(() => {
        // 檢查 sessionStorage 有沒有登入資訊
        setIsLogin(!!sessionStorage.getItem("userEmail"));
    }, []);

    return (
        <AuthContext.Provider value={{ isLogin, setIsLogin }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
