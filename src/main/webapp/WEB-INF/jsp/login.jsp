<%@ page language="java" contentType="text/html; charset=UTF-8"
    pageEncoding="UTF-8"%>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>User Login</title>


      <style>
        body {
            margin: 0;
            padding: 0;
            background: linear-gradient(to right, #1f1c2c, #928dab);
            font-family: Arial, sans-serif;
            color: #fff;
        }
       .body {
            position: absolute;
            top: 55%;
            left: 50%;
            width: 400px;
            padding: 40px;
            transform: translate(-50%, -50%);
            background: rgba(0,0,0,.6);
            box-shadow: 0 15px 25px rgba(0,0,0,.5);
            border-radius: 10px;
        }

        h1 {
            text-align: center;
            color: #03e9f4;
            margin-bottom: 25px;
            
        }

        .form-group {
            margin-bottom: 20px;
        }

        .form-group label {
            display: block;
            font-size: 16px;
            color: #03e9f4;
            margin-bottom: 8px;
        }

        .form-group input {
            width: 100%;
            padding: 10px;
            border: none;
            border-radius: 8px;
            background: rgba(255, 255, 255, 0.1);
            color: #fff;
            font-size: 15px;
            border-bottom: 2px solid #03e9f4;
            outline: none;
            transition: 0.3s;
        }

        .form-group input:focus {
            border-color: #ff105f;
        }

        button {
            width: 100%;
            padding: 12px;
            border: none;
            background: #03e9f4;
            color: #000;
            border-radius: 8px;
            font-weight: bold;
            font-size: 16px;
            cursor: pointer;
            transition: 0.4s;
        }

        button:hover {
            background: #ff105f;
            color: #fff;
     
      }  
      </style>

</head>
<body>
<jsp:include page="homemenu.jsp"></jsp:include>
<jsp:include page="admin/adminbanner.jsp"></jsp:include>

<div class="body">
   
                    <h1 class="text-white">Login</h1>
                    
                    <form action="/logincheck" method="post">
                        
                        <div class="mb-3 form-group">
                           <label>Name</label>
                           <input type="text" class="form-control" id="username" name="name" required>
                        </div>
                        
                        <div class="mb-4 form-group">
                           <label >Password</label>
                           <input type="password" class="form-control" id="password" name="psd" required>
                        </div>
                        
                        <button type="submit" class="btn btn-primary w-100">Login</button>
                    </form>
                    
                </div>
  



</body>
</html>