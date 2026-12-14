import { Route } from "react-router-dom";

export const DbcRoutes = () => (
    <>
        <Route index element={<div style={{
            display: "flex",
            height: "100vh",
            justifyContent: "center",
            alignItems: "center"
        }}>
            <div style={{
                textAlign:"center"
            }}>
                Este es un test
                <br />
                <h1 style={{
                    fontSize: "24px"
                }}>Guapo ;)</h1>
                <h2>
                    Quiero hacerte un niño LOL
                </h2>
            </div>

        </div>} />
    </>
)