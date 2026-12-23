import { isAxiosError } from "axios";
import api from "../../../lib/axios";
export async function GetUrsRequest(id) {
    try {
        const url = `/apps/urs/request/${id}`;
        const { data } = await api.get(url);
        return data;
    }
    catch (error) {
        if (isAxiosError(error) && error.response) {
            throw new Error(error.response.data.error);
        }
    }
}
export async function GetUrsRequestDetails(id) {
    try {
        const url = `/apps/urs/request/detail/${id}`;
        const { data } = await api.get(url);
        return data;
    }
    catch (error) {
        if (isAxiosError(error) && error.response) {
            throw new Error(error.response.data.error);
        }
    }
}
export async function CreateUrsRequest({ formData, id }) {
    try {
        const url = `/apps/urs/request/${id}`;
        const { data } = await api.post(url, formData);
        return data;
    }
    catch (error) {
        if (isAxiosError(error) && error.response) {
            throw new Error(error.response.data.error);
        }
    }
}
export async function UpdateUrsRequest({ formData, id, idRequest }) {
    try {
        const url = `/apps/urs/request/${id}/${idRequest}`;
        const { data } = await api.put(url, formData);
        return data;
    }
    catch (error) {
        if (isAxiosError(error) && error.response) {
            throw new Error(error.response.data.error);
        }
    }
}
export async function UpdateUrsRequestMotive({ formData, id, idRequest }) {
    try {
        const url = `/apps/urs/request/${id}/${idRequest}/motive`;
        const { data } = await api.put(url, formData);
        return data;
    }
    catch (error) {
        if (isAxiosError(error) && error.response) {
            throw new Error(error.response.data.error);
        }
    }
}
export async function CancelUrsRequest({ id, idRequest }) {
    try {
        const url = `/apps/urs/request/${id}/${idRequest}`;
        const { data } = await api.delete(url);
        return data;
    }
    catch (error) {
        if (isAxiosError(error) && error.response) {
            throw new Error(error.response.data.error);
        }
    }
}
export async function UpdateProposedDateUrsRequest({ formData, id, idRequest }) {
    try {
        const url = `/apps/urs/request/${id}/${idRequest}/ProposedDate`;
        const { data } = await api.put(url, formData);
        return data;
    }
    catch (error) {
        if (isAxiosError(error) && error.response) {
            throw new Error(error.response.data.error);
        }
    }
}
