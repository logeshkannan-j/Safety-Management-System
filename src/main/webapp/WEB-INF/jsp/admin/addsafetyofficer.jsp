<%@ page language="java" contentType="text/html; charset=UTF-8"
    pageEncoding="UTF-8"%>
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>Insert title here</title>
  <style>
        body {
            margin: 0;
            padding: 0;
            
            font-family: Arial, sans-serif;
           
        }
       .body {
           margin-top:355px;
           position: absolute;
            top: 55%;
            left: 50%;
            width: 900px;
            padding: 40px;
            transform: translate(-50%, -50%);
            background: rgba(244, 164, 96, 1);
            box-shadow: 0 15px 25px rgba(0,0,0,.20);
            border-radius: 10px;
        }

        h1 {
            text-align: center;
            color: black;
            margin-bottom: 25px;
            
        }

        .form-group {
            margin-bottom: 20px;
        }

        .form-group label {
            display: block;
            font-size: 16px;
            color: black;
            margin-bottom: 8px;
        }

        .form-group input {
            width: 100%;
            padding: 10px;
            border: none;
            border-radius: 8px;
            background: rgba(176, 224, 230, 1);
            color: white;
            font-size: 15px;
            border-bottom: 2px solid black;
            outline: none;
            transition: 0.3s;
        }

        .form-group input:focus {
            border-color: white;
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
 <jsp:include page="adminmenu.jsp"></jsp:include>
 <jsp:include page="adminbanner.jsp"></jsp:include>
 
 <div class="body">   
                <h1 class="text-black">Add Safety Officer</h1>
                 <div>
                
                    <form action="/admin/addsafetyofficerdb" method="post">
                        
                    
                        <div class="mb-4 form-group">
                           <label >Name</label>
                           <input type="text" class="form-control" id="name" name="name" required>
                        </div>
                        
                        <div class="mb-4 form-group">
                           <label >Date Of Birth</label>
                           <input type="date" class="form-control" id="dateofbirth" name="dateofbirth" required>
                        </div>
                        
                        <div class="mb-4 form-group text-white">
                          <label >Gender</label>
                           <input type="radio" name="gender"value="male">Male
                            <input type="radio" name="gender"value="female">Female
                        </div>
                        <div class="mb-4 form-group">
                           <label >Address</label>
                           <input type="text" class="form-control" id="address" name="address" required>
                        </div>
                          <div class="mb-4 form-group">
                           <label >Mobile NO</label>
                           <input type="text" class="form-control" id="mobileno" name="mobileno" required>
                        </div>
                        
                        <div class="mb-4 form-group">
                           <label >Emergency Contact Person Name</label>
                           <input type="text" class="form-control" id="emergencycontactpersonname" name="emergencycontactpersonname" required>
                        </div>
                        <div class="mb-4 form-group">
                           <label > Emergency Contact Number</label>
                           <input type="text" class="form-control" id="emergencycontactnum" name="emergencycontactnum" required>
                        </div>
                        <div class="mb-4 form-group">
                           <label >Blood-Group</label>
                           <input type="text" class="form-control" id="bloodgroup" name="bloodgroup" required>
                        </div>
                         <div class="mb-4 form-group">
                           <label >Qualification</label>
                           <input type="text" class="form-control" id="qualification" name="qualification" required>
                        </div>
                         <div class="mb-4 form-group">
                           <label >Designation</label>
                           <input type="text" class="form-control" id="designation" name="designation" required>
                        </div>
                         <div class="mb-4 form-group">
                           <label >Experience</label>
                           <input type="text" class="form-control" id="experience" name="experience" required>
                        </div>
                        <div class="mb-4 form-group">
                           <label >Current-Salary</label>
                           <input type="text" class="form-control" id="currentsalary" name="currentsalary" required>
                        </div>
                        
                        <button type="submit" class="btn btn-primary w-100">ADD</button>
                    </form>
                    
                </div>
                </div>
</body>
</html>