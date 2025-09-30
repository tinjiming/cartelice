import { GoogleLogin, googleLogout } from '@react-oauth/google';
import { jwtDecode } from 'jwt-decode';
import { useNavigate } from "react-router-dom";

export default function Landing() {

    const navigate = useNavigate();

    function handleLogout(){
        googleLogout();
    }

    return (
        <>
            <GoogleLogin
                onSuccess={(credentialResponse) => {
                    console.log(credentialResponse);
                    console.log(jwtDecode(credentialResponse.credential));
                    navigate('/member/');
                }}
                onError={() => console.log("Login failed!")}
                auto_select = {true} />
        </>
    )
}