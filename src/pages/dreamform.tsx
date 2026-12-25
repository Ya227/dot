import React from "react";

import { useNavigate } from "react-router-dom";

import { CreateDreamForm } from "../features/createDreamForm/createDreamForm";

export const FormDreams = () => {
  const navigate = useNavigate();

  const handleCreateDream = () => {
    navigate("/dashboard");
  };

  return (
    <div style={{ padding: "40px 20px" }}>
      <CreateDreamForm onSubmit={handleCreateDream} />
    </div>
  );
};

export default FormDreams;
