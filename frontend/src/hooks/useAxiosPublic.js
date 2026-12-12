"use client";

import axios from "axios";

const useAxiosPublic = () => {
    const axiosPublic = axios.create({
        baseURL:
            process.env.NEXT_PUBLIC_API_URL ||
            "https://play-house-backend.vercel.app/api",
    });

    return axiosPublic;
};

export default useAxiosPublic;