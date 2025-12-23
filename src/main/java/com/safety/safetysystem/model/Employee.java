package com.safety.safetysystem.model;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;

@Entity
public class Employee {
	   @Id
	   @GeneratedValue
	   private int eid;
	   private String name;
	   private String dateofbirth;
	   private String gender;
	   private String address;
	   private String mobileno;
	   private String  emergencycontactnum;
	   private String bloodgroup;
	   private String  designation;
	  
	   public String getDesignation() {
		return designation;
	   }
	   public void setDesignation(String designation) {
		this.designation = designation;
	   }
	   public String getBloodgroup() {
		return bloodgroup;
	   }
	   public void setBloodgroup(String bloodgroup) {
		this.bloodgroup = bloodgroup;
	   }
	   public String getEmergencycontactnum() {
		return emergencycontactnum;
	   }
	   public void setEmergencycontactnum(String emergencycontactnum) {
		this.emergencycontactnum = emergencycontactnum;
	   }
	   public String getMobileno() {
		return mobileno;
	   }
	   public void setMobileno(String mobileno) {
		this.mobileno = mobileno;
	   }
	   public String getAddress() {
		return address;
	   }
	   public void setAddress(String address) {
		this.address = address;
	   }
	   public String getGender() {
		return gender;
	   }
	   public void setGender(String gender) {
		this.gender = gender;
	   }
	   public String getDateofbirth() {
		return dateofbirth;
	   }
	   public void setDateofbirth(String dateofbirth) {
		this.dateofbirth = dateofbirth;
	   }
	   public String getName() {
		return name;
	   }
	   public void setName(String name) {
		this.name = name;
	   }
	   public int getEid() {
		return eid;
	   }
	   public void setEid(int eid) {
		this.eid = eid;
	   }
	 
	  

}
