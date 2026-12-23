import { isAxiosError } from "axios";
import api from "../../../lib/axios";
export async function GetUrsRequestScann(id) {
    try {
        //console.log(formData)
        const url = `/apps/urs/scann/${id}`;
        const { data } = await api.get(url);
        return data;
    }
    catch (error) {
        if (isAxiosError(error) && error.response) {
            throw new Error(error.response.data.error);
        }
    }
}
export async function CreateUrsRequestScann({ formData, id }) {
    try {
        //console.log(formData)
        const url = `/apps/urs/scann/${id}`;
        const { data } = await api.post(url, formData);
        return data;
    }
    catch (error) {
        if (isAxiosError(error) && error.response) {
            throw new Error(error.response.data.error);
        }
    }
}
