import React from "react";

export const App = () => {
  return (
    <>
      <h1>App</h1>
      <p>Some descriptive text</p>

      <BucketList />
      <ObjList />
    </>
  );
};

const BucketList = () => {
  return (
    <>
      <h2>Bucket list</h2>
    </>
  );
};

const ObjList = () => {
  return (
    <>
      <h2>Obj list</h2>
    </>
  );
};
