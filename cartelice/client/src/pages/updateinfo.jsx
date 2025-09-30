import { googleLogout } from '@react-oauth/google';
import { useNavigate } from "react-router-dom";

function UpdateInfo() {
    const navigate = useNavigate();

    function logout() {
        googleLogout();
        sessionStorage.clear();
        setTimeout(() => {
            navigate("/");
        }, 800);
    }

    return (
        <div className='bg-[url(/backgrounds/member_bg.png)]  bg-cover bg-center h-screen w-screen flex justify-center overflow-auto items-center'>
            <div className='bg-[rgba(255,255,255,0.3)] min-h-[200px] min-w-[280px] max-w-[600px] w-[60%] sm:w-[70%] md:w-[80%] lg:w-[90%] px-4 py-6 sm:px-6 sm:py-8 md:px-8 md:py-10 gap-4 sm:gap-6 md:gap-8 text-white rounded-radius_10 flex flex-col items-center'>
                
            </div>
        </div>
    );

}

export default UpdateInfo;