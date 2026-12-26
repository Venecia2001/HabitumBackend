import { createClient } from "@libsql/client";

const keySecret =
  "eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJhIjoicnciLCJpYXQiOjE3OTI0MjA2MzcsImlkIjoiMDFhMTU0OTYtNjIwMS03MzQwLWJlM2ItNmY1MmRhODUwMTQ3Iiwia2lkIjoiNDd0LWV6ekU0OElsU2x0UmpyOGJwZXVWa24wbnhfdEZHdnQ2dlI4bWxRVSIsInJpZCI6ImY4NDBiMTkxLTg0ZGMtNDM2OS1iNTRiLThhOWNlY2Y2ZTEyMSJ9.EEE-uIOgsejmRrjSaWfGlw4hloojAkgd5R1U1NxNfaaIeFu_kvWR5I2UtgV7p6h7BHXJpL00jw7HUWn4twuUBg";

export const db = createClient({
  url: "libsql://habitosapp-jhoandb.aws-us-east-2.turso.io",
  authToken: keySecret,
});
